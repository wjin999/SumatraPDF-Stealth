# SumatraPDF Stealth（SumatraPDF 隐身阅读版）

在 [SumatraPDF](https://github.com/sumatrapdfreader/sumatrapdf) 3.6.1 的基础上加入**隐身阅读模式**：只把文档的文字留在屏幕上，背景透明，可以吸附到任何软件的窗口里，看起来像那个软件里的文字。阅读本体仍是 SumatraPDF：PDF、EPUB、MOBI、XPS、DjVu、CBZ/CBR 等格式、目录、搜索、书签、阅读进度都照旧可用。

这是非官方的修改版，与 SumatraPDF 官方无关。

## 下载

在 [Releases](../../releases) 中下载最新的 `SumatraPDF-Stealth-<版本>-64.exe`（Windows x64 便携版），放在任意文件夹直接运行。同一个 Release 中的 `.patch` 是对应版本的源码补丁。

从旧版（copilot-reader 仓库中的 0.x）升级时直接替换 exe 即可，`SumatraPDF-stealth.txt` 中的设置会保留。

## 隐身阅读模式

在文档上单击右键 →“隐身模式”，或在“查看”菜单中选择“隐身模式”，或按 `Ctrl+Alt+S`：

- 窗口的标题栏、边框、菜单、工具栏、标签栏、侧边栏和任务栏按钮全部消失，只留下文档区域，位置不变。
- 也可以保留**正常的窗口外框**（设置中的“显示窗口外框”，或右键 →“窗口外框”）：标题栏和边框照常显示，但标题只显示“SumatraPDF”，不显示书名；菜单、工具栏、标签栏和侧边栏仍然隐藏，页面背景同样透明。带外框时可以直接拖动标题栏移动、拖动边框改变大小，松开后自动吸附到新位置下方的窗口。
- 页面背景变成透明（可以设置背景不透明度），只显示文字；文字边缘的抗锯齿按透明背景重新计算，放在任何颜色的软件上都不会有白边。页面阴影、“正在渲染”等提示也不再显示。
- 进入隐身模式时，自动**吸附到阅读器下方的窗口**：跟着它移动、改变大小，跟着它最小化和恢复，并且一直贴在它正上方（作为它的附属窗口，切换窗口时不会闪烁）；那个软件关闭后阅读器隐藏，重新打开后自动回来。
- 透明的区域仍然接收鼠标滚轮，可以直接滚动阅读。
- 隐身时从右键菜单打开的东西都看得见：“显示书签”（目录）和“显示收藏夹”会在阅读器旁边单独的小窗口里打开（左边放不下时放在右边），跟着阅读器移动、隐藏和显示，可以拖到别处、改变大小，关掉这个窗口就收起目录和收藏夹；注释编辑窗口、添加收藏的对话框和隐身模式设置都显示在阅读器上方。隐身时不显示的工具栏和滚动条，它们的开关不出现在右键菜单里。
- 退出程序时如果处于隐身模式，下次启动会自动恢复到同一位置并重新吸附。

想调整位置时：打开窗口外框后直接拖动；或者再按一次 `Ctrl+Alt+S` 退出隐身模式（窗口恢复原样，文档区域仍在原处），移动或缩放窗口后再进入。

右键菜单中的其他选项：吸附到下方窗口 / 取消吸附、窗口外框、鼠标穿透（仅在没有外框时）、隐藏图片、隐身模式设置、退出 SumatraPDF。

菜单、右键菜单、设置对话框和提示文字跟随 SumatraPDF 的界面语言（设置 → 更改语言）：已翻译为简体中文、繁体中文、日语、韩语、德语、法语、西班牙语、意大利语、葡萄牙语（葡萄牙和巴西）和俄语，其他语言显示英文。

### 全局快捷键

| 操作 | 默认快捷键 |
| --- | --- |
| 进入/退出隐身模式 | `Ctrl+Alt+S` |
| 显示/隐藏阅读器（老板键） | `Ctrl+Alt+/` |
| 开启/关闭鼠标穿透 | `Ctrl+Alt+M` |
| 下一页 | `Ctrl+Alt+.` |
| 上一页 | `Ctrl+Alt+,` |

### 设置

在“设置”菜单或右键菜单中选择“隐身模式设置…”，打开和 SumatraPDF 自己的选项一样的设置对话框：

- **阅读器窗口**：显示窗口外框、吸附到下方的窗口、未吸附时置顶、点击时激活、鼠标穿透、隐藏任务栏按钮、隐藏图片。
- **不透明度**：文字和背景的不透明度滑块。
- **全局快捷键**：点击快捷键框后按下新的组合键即可修改，按 Backspace 删除；与其他程序冲突时会提示换一个。

点“确定”后立即生效，不需要重启。设置保存在 `SumatraPDF-settings.txt` 旁边的 `SumatraPDF-stealth.txt`（便携版在 exe 所在文件夹），升级时会保留。也可以直接编辑这个文件，保存后正在运行的程序会自动读取（快捷键框无法录入 Win 键，需要时可以在文件中写 `Win+…`）：

| 设置项 | 默认值 | 说明 |
| --- | --- | --- |
| `ShowFrame` | `false` | 隐身时保留窗口外框（标题只显示“SumatraPDF”） |
| `AttachToWindow` | `true` | 进入隐身模式时吸附到下方的窗口 |
| `AlwaysOnTop` | `true` | 没有吸附时是否置顶 |
| `ActivateOnClick` | `false` | 点击阅读器时是否激活它（`false` 时下方软件保持焦点） |
| `ClickThrough` | `false` | 鼠标穿透（只在没有窗口外框时有效） |
| `HideImages` | `false` | 不显示文档中的图片（PDF、EPUB、XPS 等由 MuPDF 渲染的文档） |
| `HideFromTaskbar` | `true` | 隐身时不显示任务栏按钮 |
| `TextOpacity` | `100` | 文字不透明度（10–100） |
| `BackgroundOpacity` | `0` | 背景不透明度（0–100） |
| `Hotkey…` | 见上表 | 全局快捷键，留空表示不使用 |

文字颜色和页面背景色沿用 SumatraPDF 自己的高级设置 `FixedPageUI.TextColor` 和 `FixedPageUI.BackgroundColor`（设置 → 高级设置）。例如在深色软件上，可以把文字设为浅灰色。

## 仓库结构

| 文件 | 说明 |
| --- | --- |
| `stealth.patch` | 全部改动，作为补丁应用到上游 SumatraPDF |
| `UPSTREAM` | 补丁基于的上游仓库、标签和提交（目前是 `3.6.1rel`） |
| `VERSION` | 当前版本号 |
| `build.ps1` | 下载上游源码、应用补丁并编译的脚本 |
| `tools/test-stealth.cjs` | Windows 上的端到端测试 |
| `.github/workflows/build.yml` | 自动构建、测试和发布 |
| `.github/release-notes/` | 各版本的发布说明 |

## 构建

需要 Windows、git 和 Visual Studio 2026 或 2022（“使用 C++ 的桌面开发”工作负载）：

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
```

脚本会下载 `UPSTREAM` 中固定版本的 SumatraPDF 源码、应用 `stealth.patch` 并编译（按安装的 Visual Studio 版本选用 SumatraPDF 自带的 `vs2026` 或 `vs2022` 项目文件），结果在 `build\dist\SumatraPDF.exe`。用 `-WorkDir <文件夹>` 可以换一个工作目录。

## 修改补丁

1. 取出上游源码并应用补丁：

   ```sh
   git clone --branch 3.6.1rel --depth 1 https://github.com/sumatrapdfreader/sumatrapdf.git
   cd sumatrapdf
   git apply --whitespace=nowarn ../SumatraPDF-Stealth/stealth.patch
   git add -A && git commit -m stealth
   ```

2. 修改代码（上游文件使用 CRLF 换行），主要代码在 `src/Stealth.cpp`。
3. 重新生成补丁：`git diff HEAD~1 > ../SumatraPDF-Stealth/stealth.patch`（`.gitattributes` 让 git 原样保存补丁中的 CRLF）。

## 测试与发布

每次推送后，GitHub Actions 的“Build”工作流会自动构建，并在 Windows 上运行端到端测试（`tools/test-stealth.cjs`）：透明背景的屏幕截图检查、吸附与最小化、隐藏图片、退出后再次进入并吸附、重启后恢复；隐身时打开的目录在单独的窗口里看得见、能跳转、跟着阅读器移动和隐藏，注释编辑窗口在阅读器上方；然后用设置对话框修改设置，检查带窗口外框时的标题、透明背景、拖动外框后重新吸附、退出和重启后恢复，最后检查中文界面下的对话框和菜单。`--rounds=<n>` 可以把退出再进入重复 n 次。编译好的 `SumatraPDF.exe` 和测试截图作为构建产物保存。

在本地运行测试：

```powershell
cd tools
npm install --no-save --no-package-lock koffi@3.3.3
node test-stealth.cjs <SumatraPDF.exe 的路径>
```

发布新版本：

1. 修改 `VERSION`，在 `.github/release-notes/v<版本>.md` 写好说明。
2. 推送到 `main`：如果这个版本还没有 Release，测试通过后自动发布（已有的 Release 不会被覆盖）。也可以推送标签 `v<版本>`，或在 Actions 页面运行“Build”工作流并勾选 `release`，这两种方式会更新已有的同版本 Release。
3. 测试通过后，编译好的 exe 和补丁会发布为 GitHub Release `v<版本>`。

## 补丁改动了哪些地方

- 新文件 `src/Stealth.cpp`、`src/Stealth.h`：隐身模式本身（透明呈现、窗口外框、吸附、快捷键、设置对话框和设置文件）。
- 上游文件只加了少量挂钩：`MainWindow.h`（`isStealth` 标志）、`Canvas.cpp`（隐身时背景和呈现方式）、`EngineMupdf.cpp`（隐藏图片）、`SumatraPDF.cpp`（隐身时的窗口外框和标题；隐身时不显示菜单、工具栏、标签栏，侧边栏的目录和收藏夹改在单独的窗口里显示；处理命令）、`MainWindow.cpp`（单独窗口里的目录和收藏夹仍属于原来的阅读器窗口）、`EditAnnotations.cpp`（隐身时注释编辑窗口显示在阅读器上方）、`Menu.cpp`（“查看”“设置”菜单和右键菜单中的选项）、`Toolbar.cpp` / `SearchAndDDE.cpp`、`SumatraStartup.cpp`（启动时恢复）以及项目文件。
- `translations/translations-good.txt`：隐身模式文字的翻译，由 SumatraPDF 自己的翻译机制按界面语言选用。
- `UpdateCheck.cpp`：不检查更新，官方更新会把修改版替换成没有隐身模式的官方版本；`SumatraPDF.cpp` 的 `CrashHandlerCanUseNet()`：崩溃时不向 SumatraPDF 官方发送报告（也不从那里下载对不上的调试符号）。
- `ext/dav1d/include/compat/msvc/stdatomic.h`：移植上游后来的修复，让 3.6.1 能用新版 VS 2026 编译器编译。

## 限制

- 只支持 Windows。隐身模式用于按页显示的文档（PDF、EPUB、MOBI、FB2、XPS、DjVu、漫画、图片）；CHM 默认用内嵌网页显示，需要在高级设置中把 `ChmUI.UseFixedPageUI` 设为 `true`。
- “隐藏图片”对 MuPDF 渲染的文档有效（PDF、EPUB、XPS、CBZ 等），对 MOBI、FB2 无效。
- 隐身时不显示查找栏、通知等浮层（例如保存注释后的提示）；需要搜索时先退出隐身模式。
- 附属窗口的鼠标键盘输入与那个软件排在同一个队列：阅读器卡住时，那个软件的输入也可能跟着卡一下（关闭阅读器即可恢复）。

## 版本历史

SumatraPDF Stealth 最初在 [copilot-reader](https://github.com/wjin999/copilot-reader) 仓库的 `sumatra-stealth/` 目录中开发，发布过 0.1.0、0.2.0 和 0.2.1。搬到本仓库后版本号从 1.0.0 重新开始，1.0.0 与 0.2.1 功能相同。

## 许可

SumatraPDF 以 GPLv3 授权（部分代码为 BSD），本补丁及由它构建的程序同样以 GPLv3 发布（见 `LICENSE`），源码即上游代码加上 `stealth.patch`。
