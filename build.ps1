# Builds SumatraPDF Stealth: upstream SumatraPDF at the commit in UPSTREAM, with stealth.patch applied.
#
#   powershell -ExecutionPolicy Bypass -File build.ps1 [-WorkDir <folder>]
#
# Needs git and Visual Studio 2026 or 2022 with the "Desktop development with C++" workload. The
# source is fetched into <WorkDir>\sumatrapdf and the result is copied to <WorkDir>\dist\SumatraPDF.exe.
param(
    [string]$WorkDir = (Join-Path $PSScriptRoot 'build')
)

$ErrorActionPreference = 'Stop'

function Invoke-Checked([string]$exe, [string[]]$arguments) {
    & $exe @arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$exe $($arguments -join ' ') failed with exit code $LASTEXITCODE"
    }
}

$upstream = @{}
foreach ($line in Get-Content (Join-Path $PSScriptRoot 'UPSTREAM')) {
    if ($line -match '^\s*([a-z]+)\s*=\s*(\S+)\s*$') {
        $upstream[$Matches[1]] = $Matches[2]
    }
}
$patch = Join-Path $PSScriptRoot 'stealth.patch'
$src = Join-Path $WorkDir 'sumatrapdf'
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null

Write-Host "Fetching SumatraPDF $($upstream.tag) ($($upstream.commit))"
if (-not (Test-Path (Join-Path $src '.git'))) {
    Invoke-Checked git @('init', '--quiet', $src)
    Invoke-Checked git @('-C', $src, 'remote', 'add', 'origin', $upstream.repo)
}
Invoke-Checked git @('-C', $src, 'fetch', '--quiet', '--depth', '1', 'origin', $upstream.commit)
Invoke-Checked git @('-C', $src, 'checkout', '--quiet', '--force', 'FETCH_HEAD')
# drops files added by an earlier build's patch; keeps the ignored build output for faster rebuilds
Invoke-Checked git @('-C', $src, 'clean', '--quiet', '-fd')

Write-Host 'Applying stealth.patch'
Invoke-Checked git @('-C', $src, 'apply', '--whitespace=nowarn', $patch)

$vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
$vsPath = $null
if (Test-Path $vswhere) {
    $find = @('-latest', '-prerelease', '-requires', 'Microsoft.Component.MSBuild')
    $vsPath = & $vswhere @find -property installationPath | Select-Object -First 1
    $vsVersion = & $vswhere @find -property installationVersion | Select-Object -First 1
}
if (-not $vsPath) {
    throw 'MSBuild not found: install Visual Studio 2026 or 2022 with the C++ desktop workload'
}
$msbuild = Join-Path $vsPath 'MSBuild\Current\Bin\MSBuild.exe'
# SumatraPDF has project files for both versions (vs2026 with the v145 tools, vs2022 with v143)
if ([int]($vsVersion.Split('.')[0]) -ge 18) {
    $projects = Join-Path $src 'vs2026'
    $solution = Join-Path $projects 'SumatraPDF.slnx'
} else {
    $projects = Join-Path $src 'vs2022'
    $solution = Join-Path $projects 'SumatraPDF.sln'
}
$config = @('/p:Configuration=Release', '/p:Platform=x64', '/nologo', '/verbosity:minimal')

Write-Host "Building with $msbuild ($vsVersion)"
# SumatraPDF's own sources, the stealth mode among them, are compiled first: errors in them show up
# in minutes instead of after all the libraries. The full build below reuses what this compiles.
Invoke-Checked $msbuild (@((Join-Path $projects 'SumatraPDF.vcxproj'), '/t:ClCompile',
        '/p:BuildProjectReferences=false') + $config)
Invoke-Checked $msbuild (@($solution, '/t:SumatraPDF', '/m') + $config)

$dist = Join-Path $WorkDir 'dist'
New-Item -ItemType Directory -Force -Path $dist | Out-Null
Copy-Item (Join-Path $src 'out\rel64\SumatraPDF.exe') (Join-Path $dist 'SumatraPDF.exe') -Force
Write-Host "Built $(Join-Path $dist 'SumatraPDF.exe')"
