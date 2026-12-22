# SumatraPDF Stealth

[SumatraPDF](https://github.com/sumatrapdfreader/sumatrapdf) 3.6.1 with a **stealth reading mode**: only the text of your document stays on screen, on a transparent background, attached to the window of another program. Everything else works as in SumatraPDF, with the same formats (PDF, EPUB, MOBI, XPS, DjVu, CBZ, CBR and more).

This is an unofficial modification, not affiliated with the SumatraPDF project.

## Download

Get `SumatraPDF-Stealth-<version>-64.exe` from the [latest release](../../releases/latest) and run it. It is portable and needs 64-bit Windows. To update, replace the exe; your settings are kept.

## Stealth mode

Open a document and press `Ctrl+Alt+S`, or choose **Stealth Mode** in the right-click or View menu.

- The title bar, menus, toolbar, tabs and taskbar button disappear, and the page background turns transparent. The text stays where it was.
- The reader attaches to the window below it. It moves, resizes and minimizes with that window, hides when the window closes and comes back when it is reopened.
- To move or resize the reader, turn on **Window Frame** in the right-click menu and drag the frame. Its title shows only "SumatraPDF", and the reader attaches to the window at its new place.
- Bookmarks and favorites open in a small window next to the reader.
- If you exit in stealth mode, the next start brings the reader back to the same place.

These shortcuts work from any program:

| Shortcut | Action |
| --- | --- |
| `Ctrl+Alt+S` | Enter or leave stealth mode |
| `Ctrl+Alt+/` | Show or hide the reader |
| `Ctrl+Alt+M` | Turn click-through on or off (only without a window frame) |
| `Ctrl+Alt+.` | Next page |
| `Ctrl+Alt+,` | Previous page |

## Settings

Choose **Stealth Mode Settings...** in the Settings or right-click menu to change the shortcuts, opacity, window frame, attaching, images and more. The settings are saved in `SumatraPDF-stealth.txt`, next to `SumatraPDF-settings.txt`.

To change the text color, for example for dark windows, set `FixedPageUI.TextColor` in **Settings > Advanced Options**.

Stealth mode uses the language chosen in SumatraPDF: Chinese, Japanese, Korean, German, French, Spanish, Italian, Portuguese or Russian, and English for all others.

## Good to know

- There are no update checks, because an official update would replace this version, and no crash reports are sent to the SumatraPDF project.
- The find bar and notifications are not shown in stealth mode. Leave it to search.
- **Hide Images** has no effect on MOBI, DjVu and comic books.
- CHM files need `ChmUI.UseFixedPageUI = true` in **Settings > Advanced Options**.
- If the reader hangs while attached, the other program may freeze too. Ending SumatraPDF fixes this.

## Build

You need Windows, git, and Visual Studio 2026 or 2022 with the "Desktop development with C++" workload.

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
```

This downloads the SumatraPDF source pinned in `UPSTREAM`, applies `stealth.patch` and builds `build\dist\SumatraPDF.exe`. To run the end-to-end test on it:

```powershell
cd tools
npm install --no-save --no-package-lock koffi@3.3.3
node test-stealth.cjs ..\build\dist\SumatraPDF.exe
```

## Develop

All changes to SumatraPDF are in `stealth.patch`, most of them in the new file `src/Stealth.cpp`. To edit them, apply the patch to a clone of SumatraPDF next to this repository:

```sh
git clone --branch 3.6.1rel --depth 1 https://github.com/sumatrapdfreader/sumatrapdf.git
cd sumatrapdf
git apply --whitespace=nowarn ../SumatraPDF-Stealth/stealth.patch
```

Edit the code, keeping its CRLF line endings, and write the new patch:

```sh
git add -A
git diff --cached --output=../SumatraPDF-Stealth/stealth.patch
```

GitHub Actions builds and tests every code change. To publish a release, change `VERSION`, add `.github/release-notes/v<version>.md` and push to `main`.

## License

[GPLv3](LICENSE), like SumatraPDF.
