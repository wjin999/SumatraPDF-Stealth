// End-to-end test of the stealth reading mode of the patched SumatraPDF. Windows only.
//
//   npm install --no-save koffi@3.3.3
//   node test-stealth.cjs <path to the built SumatraPDF.exe> [--screenshot=<file.bmp>] [--rounds=<n>]
//
// A Windows Forms window with a green background plays the program the reader hides in. The test
// checks on screen captures that the page background is see-through and the text is not, that the
// reader follows that window and minimizes with it, that images can be hidden, and that stealth
// mode is left, entered again (--rounds times) and resumed after a restart. What the context menu
// opens in stealth mode must be visible: the table of contents in a window of its own next to the
// reader, the annotation editor above the reader. It then changes the
// settings in the settings dialog, checks the reader with a window frame (titled only
// "SumatraPDF", see-through, moved by its frame) and, with SumatraPDF in Chinese, the translated
// dialog and menus.
'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const koffi = require('koffi');

const CMD_STEALTH_TOGGLE = 0xe100;
const CMD_STEALTH_HIDE_IMAGES = 0xe104;
const CMD_STEALTH_SETTINGS = 0xe105;
const CMD_STEALTH_FRAME = 0xe107;
const CMD_EXIT = 213;
const CMD_TOGGLE_BOOKMARKS = 225;
const CMD_EDIT_ANNOTATIONS = 272;
const CMD_CHECK_UPDATE = 323;
const WM_COMMAND = 0x0111;
const WM_CLOSE = 0x0010;
const WM_KEYDOWN = 0x0100;
const WM_ENTERSIZEMOVE = 0x0231;
const WM_EXITSIZEMOVE = 0x0232;
const BM_SETCHECK = 0x00f1;
const BST_CHECKED = 1;
const TBM_SETPOS = 0x0405;
const HKM_SETHOTKEY = 0x0401;
const HKM_GETHOTKEY = 0x0402;
const HOTKEYF_SHIFT = 0x01;
const HOTKEYF_CONTROL = 0x02;
const HOTKEYF_ALT = 0x04;
const VK_BACK = 0x08;
const VK_END = 0x23;
const IDOK = 1;
const IDCANCEL = 2;
const MF_BYCOMMAND = 0;
const GWL_STYLE = -16;
const GWL_EXSTYLE = -20;
const WS_CAPTION = 0x00c00000;
const WS_EX_LAYERED = 0x00080000;
const WS_EX_TOOLWINDOW = 0x00000080;
const WS_EX_NOACTIVATE = 0x08000000;
const GW_OWNER = 4;
const SWP_NOSIZE = 0x0001;
const SWP_NOZORDER = 0x0004;
const SWP_NOACTIVATE = 0x0010;
const SW_MINIMIZE = 6;
const SW_RESTORE = 9;
const SRCCOPY = 0x00cc0020;
const CAPTUREBLT = 0x40000000;
const GW_HWNDPREV = 3;
const DWMWA_EXTENDED_FRAME_BOUNDS = 9;
const DWMWA_CLOAKED = 14;

const TARGET_TITLE = 'stealth test target';
const TARGET_RECT = { x: 40, y: 40, width: 920, height: 660 };
const TARGET_COLOR = [200, 230, 200]; // R, G, B

// controls of the settings dialog (Stealth.cpp)
const ID_SHOW_FRAME = 1001;
const ID_TEXT_OPACITY = 1008;
const ID_HOTKEY_NEXT_PAGE = 1023;
const ID_HOTKEY_PREVIOUS_PAGE = 1024;

const user32 = koffi.load('user32.dll');
const gdi32 = koffi.load('gdi32.dll');
const kernel32 = koffi.load('kernel32.dll');
const dwmapi = koffi.load('dwmapi.dll');
koffi.proto('int __stdcall EnumWindowsProc(intptr hwnd, intptr lParam)');
const win32 = {
  SetProcessDpiAwarenessContext: user32.func('int __stdcall SetProcessDpiAwarenessContext(intptr value)'),
  EnumWindows: user32.func('int __stdcall EnumWindows(EnumWindowsProc *callback, intptr lParam)'),
  EnumChildWindows: user32.func('int __stdcall EnumChildWindows(intptr parent, EnumWindowsProc *callback, intptr lParam)'),
  FindWindowW: user32.func('intptr __stdcall FindWindowW(str16 className, str16 windowName)'),
  FindWindowExW: user32.func('intptr __stdcall FindWindowExW(intptr parent, intptr after, str16 className, str16 windowName)'),
  GetClassNameW: user32.func('int __stdcall GetClassNameW(intptr hwnd, void *buffer, int maxCount)'),
  GetWindowTextW: user32.func('int __stdcall GetWindowTextW(intptr hwnd, void *buffer, int maxCount)'),
  GetWindowThreadProcessId: user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr hwnd, _Out_ uint32 *processId)'),
  GetWindowLongPtrW: user32.func('intptr __stdcall GetWindowLongPtrW(intptr hwnd, int index)'),
  GetWindow: user32.func('intptr __stdcall GetWindow(intptr hwnd, uint32 command)'),
  GetWindowRect: user32.func('int __stdcall GetWindowRect(intptr hwnd, void *rect)'),
  IsWindow: user32.func('int __stdcall IsWindow(intptr hwnd)'),
  IsWindowVisible: user32.func('int __stdcall IsWindowVisible(intptr hwnd)'),
  IsIconic: user32.func('int __stdcall IsIconic(intptr hwnd)'),
  DwmGetWindowAttribute: dwmapi.func('int32 __stdcall DwmGetWindowAttribute(intptr hwnd, uint32 attribute, void *value, uint32 size)'),
  SetWindowPos: user32.func('int __stdcall SetWindowPos(intptr hwnd, intptr insertAfter, int x, int y, int cx, int cy, uint32 flags)'),
  ShowWindow: user32.func('int __stdcall ShowWindow(intptr hwnd, int command)'),
  PostMessageW: user32.func('int __stdcall PostMessageW(intptr hwnd, uint32 message, uintptr wParam, intptr lParam)'),
  SendMessageW: user32.func('intptr __stdcall SendMessageW(intptr hwnd, uint32 message, uintptr wParam, intptr lParam)'),
  GetDlgItem: user32.func('intptr __stdcall GetDlgItem(intptr dialog, int id)'),
  GetMenu: user32.func('intptr __stdcall GetMenu(intptr hwnd)'),
  GetMenuStringW: user32.func('int __stdcall GetMenuStringW(intptr menu, uint32 item, void *buffer, int maxCount, uint32 flags)'),
  GetDC: user32.func('intptr __stdcall GetDC(intptr hwnd)'),
  ReleaseDC: user32.func('int __stdcall ReleaseDC(intptr hwnd, intptr hdc)'),
  CreateCompatibleDC: gdi32.func('intptr __stdcall CreateCompatibleDC(intptr hdc)'),
  CreateCompatibleBitmap: gdi32.func('intptr __stdcall CreateCompatibleBitmap(intptr hdc, int cx, int cy)'),
  SelectObject: gdi32.func('intptr __stdcall SelectObject(intptr hdc, intptr object)'),
  DeleteObject: gdi32.func('int __stdcall DeleteObject(intptr object)'),
  DeleteDC: gdi32.func('int __stdcall DeleteDC(intptr hdc)'),
  BitBlt: gdi32.func('int __stdcall BitBlt(intptr dst, int x, int y, int cx, int cy, intptr src, int x1, int y1, uint32 rop)'),
  GetDIBits: gdi32.func('int __stdcall GetDIBits(intptr hdc, intptr bitmap, uint32 start, uint32 lines, void *bits, void *info, uint32 usage)'),
  GetForegroundWindow: user32.func('intptr __stdcall GetForegroundWindow()'),
  SetForegroundWindow: user32.func('int __stdcall SetForegroundWindow(intptr hwnd)'),
  BringWindowToTop: user32.func('int __stdcall BringWindowToTop(intptr hwnd)'),
  AttachThreadInput: user32.func('int __stdcall AttachThreadInput(uint32 attach, uint32 attachTo, int doAttach)'),
  GetCurrentThreadId: kernel32.func('uint32 __stdcall GetCurrentThreadId()')
};
win32.SetProcessDpiAwarenessContext(-4);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function step(message) {
  console.log(`\n== ${message}`);
}

async function waitFor(description, probe, timeout = 15000) {
  const started = Date.now();
  for (;;) {
    const value = probe();
    if (value) {
      console.log(`  ${description}: ${Date.now() - started} ms`);
      return value;
    }
    if (Date.now() - started > timeout) throw new Error(`Timed out waiting for ${description}`);
    await sleep(50);
  }
}

function readRect(buffer) {
  const left = buffer.readInt32LE(0);
  const top = buffer.readInt32LE(4);
  return { x: left, y: top, width: buffer.readInt32LE(8) - left, height: buffer.readInt32LE(12) - top };
}

function windowRect(hwnd) {
  const buffer = Buffer.alloc(16);
  win32.GetWindowRect(hwnd, buffer);
  return readRect(buffer);
}

// the visible frame, without the invisible resize borders
function frameBounds(hwnd) {
  const buffer = Buffer.alloc(16);
  if (win32.DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, buffer, 16) !== 0) return windowRect(hwnd);
  return readRect(buffer);
}

function isCloaked(hwnd) {
  const buffer = Buffer.alloc(4);
  return win32.DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, buffer, 4) === 0 && buffer.readUInt32LE(0) !== 0;
}

const center = (r) => ({ x: r.x + Math.floor(r.width / 2), y: r.y + Math.floor(r.height / 2) });
const contains = (r, p) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
const near = (a, b, keys = ['x', 'y', 'width', 'height']) => keys.every((key) => Math.abs(a[key] - b[key]) <= 1);
const nearPlace = (a, b) => near(a, b, ['x', 'y']);

// whether hwnd is somewhere above other in the z-order
function isAbove(hwnd, other) {
  for (let w = Number(win32.GetWindow(other, GW_HWNDPREV)); w; w = Number(win32.GetWindow(w, GW_HWNDPREV))) {
    if (w === hwnd) return true;
  }
  return false;
}

// Activates hwnd as a user clicking it would. A program that is not in the foreground may not raise
// its window over the foreground window by itself; sharing the input state of the foreground
// thread for the moment lifts that.
async function bringToFront(hwnd) {
  const foreground = Number(win32.GetForegroundWindow());
  if (foreground === hwnd) return;
  const self = win32.GetCurrentThreadId();
  const thread = foreground ? win32.GetWindowThreadProcessId(foreground, [0]) : 0;
  const attached = thread && thread !== self && win32.AttachThreadInput(self, thread, 1);
  try {
    win32.BringWindowToTop(hwnd);
    win32.SetForegroundWindow(hwnd);
  } finally {
    if (attached) win32.AttachThreadInput(self, thread, 0);
  }
  await waitFor('SumatraPDF in front', () => Number(win32.GetForegroundWindow()) === hwnd);
}

function text(method, hwnd) {
  const buffer = Buffer.alloc(1024);
  const length = win32[method](hwnd, buffer, 512);
  return buffer.toString('utf16le', 0, Math.max(0, length) * 2);
}

function processIdOf(hwnd) {
  const pid = [0];
  win32.GetWindowThreadProcessId(hwnd, pid);
  return pid[0];
}

function topWindowsOf(pid, className) {
  const found = [];
  win32.EnumWindows((hwnd) => {
    if (processIdOf(hwnd) === pid && text('GetClassNameW', hwnd) === className) found.push(hwnd);
    return 1;
  }, 0);
  return found;
}

// the visible window of the table of contents and the favorites in stealth mode, or 0
const sidebarOf = (app) =>
  topWindowsOf(app.child.pid, 'SUMATRA_PDF_STEALTH_SIDEBAR').find((hwnd) => win32.IsWindowVisible(hwnd)) || 0;

// a visible tree view somewhere inside parent, or 0
function treeIn(parent) {
  let found = 0;
  win32.EnumChildWindows(parent, (hwnd) => {
    if (text('GetClassNameW', hwnd) !== 'SysTreeView32' || !win32.IsWindowVisible(hwnd)) return 1;
    found = hwnd;
    return 0;
  }, 0);
  return found;
}

// the visible top-level window of the process whose title matches pattern, or 0
function topWindowWithTitle(pid, pattern) {
  let found = 0;
  win32.EnumWindows((hwnd) => {
    if (processIdOf(hwnd) !== pid || !win32.IsWindowVisible(hwnd) || !pattern.test(title(hwnd))) return 1;
    found = hwnd;
    return 0;
  }, 0);
  return found;
}

// a window inside parent whose text matches pattern, or 0
function childWithText(parent, pattern) {
  let found = 0;
  win32.EnumChildWindows(parent, (hwnd) => {
    if (!pattern.test(text('GetWindowTextW', hwnd))) return 1;
    found = hwnd;
    return 0;
  }, 0);
  return found;
}

function describe(hwnd) {
  if (!hwnd) return 'none';
  const state = [win32.IsWindowVisible(hwnd) ? 'visible' : 'hidden'];
  if (win32.IsIconic(hwnd)) state.push('minimized');
  if (isCloaked(hwnd)) state.push('cloaked');
  const ex = (exStyle(hwnd) >>> 0).toString(16);
  return `0x${Number(hwnd).toString(16)} pid ${processIdOf(hwnd)} "${text('GetClassNameW', hwnd)}" "${text('GetWindowTextW', hwnd)}" ` +
    `${state.join(' ')} exstyle 0x${ex} frame ${JSON.stringify(frameBounds(hwnd))}`;
}

// what the reader is attached to and what lies below it, for when that is not the target window
function diagnose(app, target, dir) {
  const point = center(windowRect(app.frame));
  console.log('  -- diagnostics --');
  console.log(`  reader: ${describe(app.frame)}, center ${JSON.stringify(point)}`);
  console.log(`  owner: ${describe(ownerOf(app.frame))}`);
  console.log(`  target: ${describe(target.hwnd)}`);
  console.log(`  foreground: ${describe(Number(win32.GetForegroundWindow()))}`);
  try {
    const kept = settingsText(dir).split(/\r?\n/).filter((line) => /^(AttachToWindow|AlwaysOnTop|ResumeStealth|StealthRect|Attached|Anchor)/.test(line));
    console.log(`  settings: ${kept.join(' | ')}`);
  } catch (error) {
    console.log(`  settings: ${error.message}`);
  }
  listWindows(point);
}

function listWindows(point) {
  console.log('  visible windows, front to back (* = under the center of the reader):');
  win32.EnumWindows((hwnd) => {
    if (win32.IsWindowVisible(hwnd)) console.log(`  ${contains(frameBounds(hwnd), point) ? '*' : ' '} ${describe(hwnd)}`);
    return 1;
  }, 0);
}

async function waitForAttachment(description, app, target, dir) {
  try {
    await waitFor(description, () => ownerOf(app.frame) === target.hwnd);
  } catch (error) {
    diagnose(app, target, dir);
    throw error;
  }
}

const style = (hwnd) => Number(win32.GetWindowLongPtrW(hwnd, GWL_STYLE));
const exStyle = (hwnd) => Number(win32.GetWindowLongPtrW(hwnd, GWL_EXSTYLE));
const ownerOf = (hwnd) => Number(win32.GetWindow(hwnd, GW_OWNER)) || 0;
const title = (hwnd) => text('GetWindowTextW', hwnd);
// the reader without a frame: a layered window
const isStealth = (hwnd) => (exStyle(hwnd) & WS_EX_LAYERED) !== 0 && (style(hwnd) & WS_CAPTION) === 0;
// the reader with a frame: a normal frame, not activated by clicks, titled only "SumatraPDF"
const isFramedStealth = (hwnd) => (style(hwnd) & WS_CAPTION) !== 0 && (exStyle(hwnd) & WS_EX_LAYERED) === 0 &&
  (exStyle(hwnd) & WS_EX_NOACTIVATE) !== 0 && title(hwnd) === 'SumatraPDF';
const isNormal = (hwnd, pdf) => (style(hwnd) & WS_CAPTION) !== 0 && (exStyle(hwnd) & (WS_EX_LAYERED | WS_EX_NOACTIVATE)) === 0 &&
  title(hwnd).includes(path.basename(pdf));
const canvasOf = (app) => Number(win32.FindWindowExW(app.frame, 0, 'SUMATRA_PDF_CANVAS', null));
// where the document is on the screen
const documentRect = (app) => windowRect(canvasOf(app));

function menuText(menu, id) {
  const buffer = Buffer.alloc(1024);
  const length = win32.GetMenuStringW(menu, id, buffer, 512, MF_BYCOMMAND);
  return buffer.toString('utf16le', 0, Math.max(0, length) * 2);
}

// what the screen shows in rect, layered windows included, as RGB pixels
function capture(rect) {
  const screen = win32.GetDC(0);
  const dc = win32.CreateCompatibleDC(screen);
  const bitmap = win32.CreateCompatibleBitmap(screen, rect.width, rect.height);
  const previous = win32.SelectObject(dc, bitmap);
  win32.BitBlt(dc, 0, 0, rect.width, rect.height, screen, rect.x, rect.y, SRCCOPY | CAPTUREBLT);
  win32.SelectObject(dc, previous);
  const info = Buffer.alloc(44);
  info.writeUInt32LE(40, 0);
  info.writeInt32LE(rect.width, 4);
  info.writeInt32LE(-rect.height, 8);
  info.writeUInt16LE(1, 12);
  info.writeUInt16LE(32, 14);
  const bits = Buffer.alloc(rect.width * rect.height * 4);
  win32.GetDIBits(dc, bitmap, 0, rect.height, bits, info, 0);
  win32.DeleteObject(bitmap);
  win32.DeleteDC(dc);
  win32.ReleaseDC(0, screen);
  return { width: rect.width, height: rect.height, bits };
}

// g: the window behind (TARGET_COLOR), W: white, #: dark, .: anything else
function classify(image, i) {
  const b = image.bits[i * 4];
  const g = image.bits[i * 4 + 1];
  const r = image.bits[i * 4 + 2];
  if (Math.abs(r - TARGET_COLOR[0]) <= 8 && Math.abs(g - TARGET_COLOR[1]) <= 8 && Math.abs(b - TARGET_COLOR[2]) <= 8) return 'g';
  if (r >= 248 && g >= 248 && b >= 248) return 'W';
  if (r + g + b < 3 * 110) return '#';
  return '.';
}

function analyze(image) {
  const counts = { g: 0, W: 0, '#': 0, '.': 0 };
  const total = image.width * image.height;
  for (let i = 0; i < total; i += 1) counts[classify(image, i)] += 1;
  const background = counts.g;
  const white = counts.W;
  const dark = counts['#'];
  return { total, background, white, dark, backgroundShare: background / total, whiteShare: white / total };
}

// a coarse picture of a capture for the log: each character is the most common class of its cell
function sketch(image, columns = 52, rows = 13) {
  const lines = [];
  for (let row = 0; row < rows; row += 1) {
    let line = '';
    for (let column = 0; column < columns; column += 1) {
      const counts = { g: 0, W: 0, '#': 0, '.': 0 };
      const x0 = Math.floor((column * image.width) / columns);
      const x1 = Math.max(x0 + 1, Math.floor(((column + 1) * image.width) / columns));
      const y0 = Math.floor((row * image.height) / rows);
      const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * image.height) / rows));
      for (let y = y0; y < Math.min(y1, image.height); y += 1) {
        for (let x = x0; x < Math.min(x1, image.width); x += 1) counts[classify(image, y * image.width + x)] += 1;
      }
      line += Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    }
    lines.push(`    |${line}|`);
  }
  return lines.join('\n');
}

// the numbers and a sketch of a capture, in the log
function examine(image, label = '') {
  const stats = analyze(image);
  console.log(`  ${label}${JSON.stringify(stats)}`);
  console.log(sketch(image));
  return stats;
}

function saveBmp(image, file) {
  const header = Buffer.alloc(54);
  header.write('BM', 0, 'ascii');
  header.writeUInt32LE(54 + image.bits.length, 2);
  header.writeUInt32LE(54, 10);
  header.writeUInt32LE(40, 14);
  header.writeInt32LE(image.width, 18);
  header.writeInt32LE(-image.height, 22);
  header.writeUInt16LE(1, 26);
  header.writeUInt16LE(32, 28);
  header.writeUInt32LE(image.bits.length, 34);
  fs.writeFileSync(file, Buffer.concat([header, image.bits]));
  console.log(`  saved ${file}`);
}

// three pages of Helvetica text, with a table of contents (Page 1 to Page 3); the first page also
// has a dark gray image block near the top
function writeTestPdf(file) {
  const pages = [];
  for (let page = 1; page <= 3; page += 1) {
    const lines = [];
    for (let line = 1; line <= 24; line += 1) {
      lines.push(`(Stealth reading test, page ${page}, line ${line}: the quick brown fox jumps over the lazy dog.) '`);
    }
    const image = page === 1 ? 'q 500 0 0 190 56 595 cm BI /W 1 /H 1 /BPC 8 /CS /G ID @ EI Q\n' : '';
    pages.push(`${image}BT /F1 15 Tf 50 560 Td 21 TL\n${lines.join('\n')}\nET\n`);
  }
  const objects = [];
  const fontId = 3 + pages.length * 2;
  const outlinesId = fontId + 1;
  objects.push(`<< /Type /Catalog /Pages 2 0 R /Outlines ${outlinesId} 0 R >>`);
  const kids = pages.map((_, i) => `${3 + i * 2} 0 R`).join(' ');
  objects.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  pages.forEach((content, i) => {
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${4 + i * 2} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`);
    objects.push(`<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}endstream`);
  });
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const itemId = (i) => outlinesId + 1 + i;
  objects.push(`<< /Type /Outlines /First ${itemId(0)} 0 R /Last ${itemId(pages.length - 1)} 0 R /Count ${pages.length} >>`);
  pages.forEach((_, i) => {
    const links = [i > 0 ? `/Prev ${itemId(i - 1)} 0 R` : '', i < pages.length - 1 ? `/Next ${itemId(i + 1)} 0 R` : ''].join(' ');
    objects.push(`<< /Title (Page ${i + 1}) /Parent ${outlinesId} 0 R ${links} /Dest [${3 + i * 2} 0 R /XYZ 0 792 null] >>`);
  });
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  fs.writeFileSync(file, pdf, 'latin1');
}

async function startTarget() {
  const r = TARGET_RECT;
  const script = `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$form = New-Object System.Windows.Forms.Form
$form.Text = '${TARGET_TITLE}'
$form.StartPosition = [System.Windows.Forms.FormStartPosition]::Manual
$form.Location = New-Object System.Drawing.Point(${r.x}, ${r.y})
$form.Size = New-Object System.Drawing.Size(${r.width}, ${r.height})
$form.BackColor = [System.Drawing.Color]::FromArgb(${TARGET_COLOR.join(', ')})
[System.Windows.Forms.Application]::Run($form)
`;
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script], {
    stdio: ['ignore', 'inherit', 'inherit']
  });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  const hwnd = await waitFor('target window', () => {
    const found = Number(win32.FindWindowW(null, TARGET_TITLE));
    return found && processIdOf(found) === child.pid && win32.IsWindowVisible(found) ? found : 0;
  }, 30000);
  return { hwnd, child, exited };
}

// With `resumes`, SumatraPDF comes back in stealth mode, whose title does not show the document.
async function launchSumatra(exe, pdf, resumes = false) {
  const child = spawn(exe, [pdf], { stdio: 'ignore' });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  const frame = await waitFor('SumatraPDF window with the document', () => {
    for (const hwnd of topWindowsOf(child.pid, 'SUMATRA_PDF_FRAME')) {
      if (resumes || title(hwnd).includes(path.basename(pdf))) return hwnd;
    }
    return 0;
  }, 30000);
  return { child, exited, frame };
}

async function openSettingsDialog(app) {
  win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_SETTINGS, 0);
  return waitFor('settings dialog', () => topWindowsOf(app.child.pid, '#32770').find((hwnd) => win32.IsWindowVisible(hwnd)) || 0);
}

// sets values in SumatraPDF-settings.txt, which SumatraPDF reads when it starts
function setSumatraSettings(dir, values) {
  const file = path.join(dir, 'SumatraPDF-settings.txt');
  let content = fs.readFileSync(file, 'utf8');
  for (const [key, value] of Object.entries(values)) {
    const line = new RegExp(`^${key} = .*$`, 'm');
    content = line.test(content) ? content.replace(line, `${key} = ${value}`) : `${key} = ${value}\r\n${content}`;
  }
  fs.writeFileSync(file, content);
}

async function quit(app) {
  win32.PostMessageW(app.frame, WM_COMMAND, CMD_EXIT, 0);
  const done = await Promise.race([app.exited.then(() => true), sleep(15000).then(() => false)]);
  if (!done) {
    app.child.kill();
    throw new Error('SumatraPDF did not exit');
  }
}

const settingsFile = (dir) => path.join(dir, 'SumatraPDF-stealth.txt');

// SumatraPDF does not let others read the file while it writes it
function settingsText(dir) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return fs.readFileSync(settingsFile(dir), 'utf8');
    } catch (error) {
      if (!['EBUSY', 'EPERM', 'EACCES'].includes(error.code) || attempt >= 100) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
    }
  }
}

async function main() {
  assert.equal(process.platform, 'win32', 'this test runs on Windows');
  const builtExe = path.resolve(process.argv[2] || '');
  assert.ok(fs.existsSync(builtExe), `no SumatraPDF.exe at ${builtExe}`);
  const screenshotArg = process.argv.find((arg) => arg.startsWith('--screenshot='));
  const screenshot = screenshotArg ? path.resolve(screenshotArg.slice('--screenshot='.length)) : null;
  const roundsArg = process.argv.find((arg) => arg.startsWith('--rounds='));
  const rounds = roundsArg ? Number(roundsArg.slice('--rounds='.length)) : 3;
  assert.ok(Number.isInteger(rounds) && rounds >= 1, '--rounds=<n> takes a whole number of at least 1');

  // portable mode: settings next to the exe in a fresh folder
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sumatra-stealth-'));
  const exe = path.join(dir, 'SumatraPDF.exe');
  fs.copyFileSync(builtExe, exe);
  // the table of contents is opened by the test, not when the document opens
  fs.writeFileSync(path.join(dir, 'SumatraPDF-settings.txt'), 'CheckForUpdates = false\r\nShowToc = false\r\n');
  const pdf = path.join(dir, 'stealth-test.pdf');
  writeTestPdf(pdf);
  console.log(`Testing ${builtExe} in ${dir}`);

  const target = await startTarget();
  let app = await launchSumatra(exe, pdf);
  try {
    step('Entering stealth mode keeps only the document, at the same place');
    win32.SetWindowPos(app.frame, 0, 160, 110, 640, 520, SWP_NOACTIVATE);
    await sleep(1500);
    // as a user would have it: the reader in front of the program it is placed over
    if (!isAbove(app.frame, target.hwnd)) {
      console.log('  SumatraPDF opened behind the target window; activating it');
      await bringToFront(app.frame);
    }
    assert.ok(isAbove(app.frame, target.hwnd), 'SumatraPDF is in front of the target window');
    const canvas = Number(win32.FindWindowExW(app.frame, 0, 'SUMATRA_PDF_CANVAS', null));
    assert.ok(canvas, 'canvas window');
    const canvasRect = windowRect(canvas);
    console.log(`  canvas before: ${JSON.stringify(canvasRect)}`);
    listWindows(center(canvasRect));
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_TOGGLE, 0);
    await waitFor('stealth styles', () => isStealth(app.frame));
    assert.ok(exStyle(app.frame) & WS_EX_TOOLWINDOW, 'no taskbar button');
    assert.equal(title(app.frame), 'SumatraPDF', 'the title does not show the document');
    const stealthRect = windowRect(app.frame);
    console.log(`  stealth window: ${JSON.stringify(stealthRect)}`);
    assert.deepEqual(stealthRect, canvasRect, 'the reader stays where the document was');

    step('It is attached to the window below');
    await waitForAttachment('owned by the target window', app, target, dir);
    const settings = settingsText(dir);
    assert.match(settings, /^ResumeStealth = true$/m);
    assert.match(settings, /^AttachedProcess = powershell\.exe$/im);
    assert.match(settings, new RegExp(`^AttachedTitle = ${TARGET_TITLE}$`, 'm'));

    step('Only the text is drawn: the page background shows the window behind');
    await sleep(2000);
    let image = capture(stealthRect);
    if (screenshot) saveBmp(image, screenshot);
    let stats = examine(image);
    assert.ok(stats.backgroundShare > 0.5, 'mostly the green of the window behind');
    assert.ok(stats.whiteShare < 0.02, 'no white page');
    assert.ok(stats.dark > 2000, 'text and the image are visible');
    const darkWithImage = stats.dark;

    step('Hide images leaves the image out');
    // a virus scanner or an editor may have the settings file open: it is saved all the same
    const openedByOthers = fs.openSync(settingsFile(dir), 'r');
    try {
      win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_HIDE_IMAGES, 0);
      await waitFor('HideImages saved while another program has the file open', () => /^HideImages = true$/m.test(settingsText(dir)));
    } finally {
      fs.closeSync(openedByOthers);
    }
    await sleep(2500);
    image = capture(stealthRect);
    if (screenshot) saveBmp(image, screenshot.replace(/\.bmp$/i, '-no-images.bmp'));
    stats = examine(image);
    assert.ok(stats.dark < darkWithImage - 10000, `the image is gone (${darkWithImage} -> ${stats.dark} dark pixels)`);
    assert.ok(stats.dark > 1000, 'the text is still there');
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_HIDE_IMAGES, 0);
    await waitFor('HideImages off', () => /^HideImages = false$/m.test(settingsText(dir)));

    for (let round = 1; round <= rounds; round += 1) {
      const suffix = rounds > 1 ? ` (${round} of ${rounds})` : '';
      step(`It follows the window and minimizes with it${suffix}`);
      const before = windowRect(app.frame);
      // SetWindowPos places the window rectangle, which includes the invisible resize borders
      const targetBefore = windowRect(target.hwnd);
      const dx = round % 2 ? 30 : -30;
      const dy = round % 2 ? 20 : -20;
      win32.SetWindowPos(target.hwnd, 0, targetBefore.x + dx, targetBefore.y + dy, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
      await waitFor('reader moved with the window', () => {
        const now = windowRect(app.frame);
        return Math.abs(now.x - (before.x + dx)) <= 1 && Math.abs(now.y - (before.y + dy)) <= 1;
      });
      win32.ShowWindow(target.hwnd, SW_MINIMIZE);
      await waitFor('reader hidden with the minimized window', () => !win32.IsWindowVisible(app.frame));
      win32.ShowWindow(target.hwnd, SW_RESTORE);
      await waitFor('reader shown with the restored window', () => win32.IsWindowVisible(app.frame));

      // left right away: the window events of the restore may still be waiting to be handled
      step(`Leaving stealth mode brings the normal window back around the document${suffix}`);
      win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_TOGGLE, 0);
      await waitFor('normal styles', () => (style(app.frame) & WS_CAPTION) !== 0 && (exStyle(app.frame) & WS_EX_LAYERED) === 0);
      assert.equal(ownerOf(app.frame), 0, 'no longer owned');
      await waitFor('ResumeStealth off', () => /^ResumeStealth = false$/m.test(settingsText(dir)));
      const expected = { x: before.x + dx, y: before.y + dy, width: before.width, height: before.height };
      const shown = windowRect(canvas);
      console.log(`  normal window ${JSON.stringify(windowRect(app.frame))}, document ${JSON.stringify(shown)}`);
      assert.ok(near(shown, expected),
        `the document is where the reader was, ${JSON.stringify(expected)}`);

      step(`Checking for updates only says why it does not: an official update would replace this build${suffix}`);
      win32.PostMessageW(app.frame, WM_COMMAND, CMD_CHECK_UPDATE, 0);
      await waitFor('the notice', () => childWithText(app.frame, /does not check for updates|\u4e0d\u68c0\u67e5\u66f4\u65b0/));

      step(`Entering stealth mode again attaches it to the window below${suffix}`);
      win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_TOGGLE, 0);
      await waitFor('stealth again', () => isStealth(app.frame));
      await waitForAttachment('attached again', app, target, dir);
      console.log(`  reader ${JSON.stringify(windowRect(app.frame))}`);
    }

    step('Stealth mode resumes after a restart');
    let targetNow;
    const savedRect = windowRect(app.frame);
    await quit(app);
    assert.match(settingsText(dir), /^ResumeStealth = true$/m);
    app = await launchSumatra(exe, pdf, true);
    await waitFor('stealth resumed', () => isStealth(app.frame));
    await waitForAttachment('attached after the restart', app, target, dir);
    const resumedRect = windowRect(app.frame);
    console.log(`  before quitting ${JSON.stringify(savedRect)}, after restarting ${JSON.stringify(resumedRect)}`);
    assert.ok(Math.abs(resumedRect.x - savedRect.x) <= 1 && Math.abs(resumedRect.y - savedRect.y) <= 1, 'same place');

    step('The table of contents opened in stealth mode shows in a window of its own next to the reader');
    const readerRect = windowRect(app.frame);
    const readerDark = analyze(capture(readerRect)).dark;
    // what "Show Bookmarks" in the context menu sends
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_TOGGLE_BOOKMARKS, 0);
    const sidebar = await waitFor('table of contents window', () => sidebarOf(app));
    assert.equal(ownerOf(sidebar), app.frame, 'owned by the reader, which keeps it above the reader');
    assert.equal(title(sidebar), 'SumatraPDF', 'its title does not show the document');
    const tree = treeIn(sidebar);
    assert.ok(tree && win32.IsWindowVisible(tree), 'the tree of the table of contents is in it');
    assert.ok(isStealth(app.frame), 'the reader stays in stealth mode');
    assert.ok(near(windowRect(app.frame), readerRect), 'the reader stays where it was');
    await sleep(1500);
    const sidebarBounds = frameBounds(sidebar);
    console.log(`  reader ${JSON.stringify(readerRect)}, table of contents ${JSON.stringify(sidebarBounds)}`);
    const sidebarImage = capture(sidebarBounds);
    if (screenshot) saveBmp(sidebarImage, screenshot.replace(/\.bmp$/i, '-toc.bmp'));
    stats = examine(sidebarImage, 'table of contents: ');
    assert.ok(stats.backgroundShare < 0.05, 'the table of contents is not see-through');
    assert.ok(stats.dark > 30, 'its entries are drawn');

    step('Choosing an entry of the table of contents turns to its page');
    // the last entry, Page 3: the image of page 1 goes out of view
    win32.PostMessageW(tree, WM_KEYDOWN, VK_END, 0);
    await waitFor('page 3 shown', () => analyze(capture(readerRect)).dark < readerDark - 10000);
    examine(capture(readerRect), 'reader: ');

    step('The table of contents window stays where the user puts it, follows the reader and hides with it');
    const sidebarRect = windowRect(sidebar);
    const sidebarWanted = { x: readerRect.x + 20, y: readerRect.y + 20 };
    win32.SendMessageW(sidebar, WM_ENTERSIZEMOVE, 0, 0);
    win32.SetWindowPos(sidebar, 0, sidebarWanted.x, sidebarWanted.y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    win32.SendMessageW(sidebar, WM_EXITSIZEMOVE, 0, 0);
    await sleep(500);
    assert.ok(nearPlace(windowRect(sidebar), sidebarWanted), `moved from ${JSON.stringify(sidebarRect)}`);
    targetNow = windowRect(target.hwnd);
    win32.SetWindowPos(target.hwnd, 0, targetNow.x + 30, targetNow.y + 20, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    await waitFor('table of contents moved with the reader',
      () => nearPlace(windowRect(sidebar), { x: sidebarWanted.x + 30, y: sidebarWanted.y + 20 }));
    win32.ShowWindow(target.hwnd, SW_MINIMIZE);
    await waitFor('reader and table of contents hidden with the minimized window',
      () => !win32.IsWindowVisible(app.frame) && !win32.IsWindowVisible(sidebar));
    win32.ShowWindow(target.hwnd, SW_RESTORE);
    await waitFor('reader and table of contents shown with the restored window',
      () => win32.IsWindowVisible(app.frame) && win32.IsWindowVisible(sidebar));
    targetNow = windowRect(target.hwnd);
    win32.SetWindowPos(target.hwnd, 0, targetNow.x - 30, targetNow.y - 20, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    await waitFor('reader back in place', () => nearPlace(windowRect(app.frame), readerRect));

    step('Closing the window closes the table of contents');
    win32.PostMessageW(sidebar, WM_CLOSE, 0, 0);
    await waitFor('table of contents closed', () => !win32.IsWindow(sidebar));
    assert.ok(isStealth(app.frame), 'the reader stays in stealth mode');

    step('The annotation editor opened in stealth mode is above the reader');
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_EDIT_ANNOTATIONS, 0);
    const editor = await waitFor('annotation editor', () => topWindowWithTitle(app.child.pid, /^Annotations: /));
    assert.equal(ownerOf(editor), app.frame, 'owned by the reader, which keeps it above the reader');
    assert.ok(isAbove(editor, app.frame), 'above the reader');
    win32.PostMessageW(editor, WM_CLOSE, 0, 0);
    await waitFor('annotation editor closed', () => !win32.IsWindowVisible(editor) || !win32.IsWindow(editor));

    step('The settings dialog shows the settings and saves the changes');
    let dialog = await openSettingsDialog(app);
    assert.equal(title(dialog), 'Stealth Mode Settings');
    assert.ok(childWithText(dialog, /^Show a window frame \(its title shows only SumatraPDF\)$/), 'the window frame option');
    assert.ok(childWithText(dialog, /^Global shortcuts$/), 'the shortcuts');
    const previousPage = Number(win32.GetDlgItem(dialog, ID_HOTKEY_PREVIOUS_PAGE));
    const nextPage = Number(win32.GetDlgItem(dialog, ID_HOTKEY_NEXT_PAGE));
    assert.notEqual(Number(win32.SendMessageW(previousPage, HKM_GETHOTKEY, 0, 0)), 0, 'the previous page shortcut is shown');
    win32.PostMessageW(previousPage, WM_KEYDOWN, VK_BACK, 0);
    await waitFor('Backspace removes the shortcut', () => Number(win32.SendMessageW(previousPage, HKM_GETHOTKEY, 0, 0)) === 0);
    win32.SendMessageW(nextPage, HKM_SETHOTKEY, ((HOTKEYF_CONTROL | HOTKEYF_ALT | HOTKEYF_SHIFT) << 8) | 0x4e, 0);
    win32.SendMessageW(Number(win32.GetDlgItem(dialog, ID_SHOW_FRAME)), BM_SETCHECK, BST_CHECKED, 0);
    win32.SendMessageW(Number(win32.GetDlgItem(dialog, ID_TEXT_OPACITY)), TBM_SETPOS, 1, 80);
    let place = documentRect(app);
    win32.PostMessageW(dialog, WM_COMMAND, IDOK, 0);
    await waitFor('dialog closed', () => !win32.IsWindow(dialog));
    const saved = await waitFor('settings saved', () => {
      const content = settingsText(dir);
      return /^ShowFrame = true$/m.test(content) ? content : '';
    });
    assert.match(saved, /^TextOpacity = 80$/m);
    assert.match(saved, /^HotkeyNextPage = Ctrl\+Alt\+Shift\+N$/m);
    assert.match(saved, /^HotkeyPreviousPage =\s*$/m);

    step('With a window frame: a normal frame titled only SumatraPDF, around the same document area');
    await waitFor('window frame', () => isFramedStealth(app.frame));
    assert.equal(ownerOf(app.frame), target.hwnd, 'still attached');
    let documentNow = documentRect(app);
    console.log(`  document ${JSON.stringify(place)} -> ${JSON.stringify(documentNow)}, frame ${JSON.stringify(frameBounds(app.frame))}`);
    assert.ok(near(documentNow, place), 'the document stays where it was');

    step('The page background of the framed reader shows the window behind, its title bar does not');
    await sleep(2000);
    const bounds = frameBounds(app.frame);
    if (screenshot) saveBmp(capture(bounds), screenshot.replace(/\.bmp$/i, '-frame.bmp'));
    stats = examine(capture(documentNow), 'document: ');
    assert.ok(stats.backgroundShare > 0.5, 'mostly the green of the window behind');
    assert.ok(stats.whiteShare < 0.02, 'no white page');
    assert.ok(stats.dark > 1000, 'the text is visible');
    const titleBar = { x: bounds.x + 8, y: bounds.y + 4, width: bounds.width - 16, height: documentNow.y - bounds.y - 8 };
    assert.ok(titleBar.height >= 10, `a title bar above the document: ${JSON.stringify(titleBar)}`);
    const titleBarStats = examine(capture(titleBar), 'title bar: ');
    assert.ok(titleBarStats.backgroundShare < 0.2, 'the title bar is not see-through');

    step('With a window frame it follows the window and minimizes with it');
    targetNow = windowRect(target.hwnd);
    win32.SetWindowPos(target.hwnd, 0, targetNow.x + 30, targetNow.y + 20, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    await waitFor('reader moved with the window', () => nearPlace(documentRect(app), { x: documentNow.x + 30, y: documentNow.y + 20 }));
    win32.ShowWindow(target.hwnd, SW_MINIMIZE);
    await waitFor('reader hidden with the minimized window', () => !win32.IsWindowVisible(app.frame));
    win32.ShowWindow(target.hwnd, SW_RESTORE);
    await waitFor('reader shown with the restored window', () => win32.IsWindowVisible(app.frame));

    step('Moved by its frame, it stays where it is put and is attached there');
    documentNow = documentRect(app);
    const frameRect = windowRect(app.frame);
    const wanted = { x: documentNow.x + 40, y: documentNow.y + 30 };
    // what Windows sends around a move with the mouse
    win32.SendMessageW(app.frame, WM_ENTERSIZEMOVE, 0, 0);
    win32.SetWindowPos(app.frame, 0, frameRect.x + 40, frameRect.y + 30, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    // the reader does not go back to its place over the window while it is moved
    await sleep(1500);
    assert.ok(nearPlace(documentRect(app), wanted), `moved: ${JSON.stringify(documentRect(app))}`);
    win32.SendMessageW(app.frame, WM_EXITSIZEMOVE, 0, 0);
    await sleep(1500);
    assert.ok(nearPlace(documentRect(app), wanted), `still there after the move: ${JSON.stringify(documentRect(app))}`);
    assert.equal(ownerOf(app.frame), target.hwnd, 'attached to the window below its new place');
    targetNow = windowRect(target.hwnd);
    win32.SetWindowPos(target.hwnd, 0, targetNow.x - 30, targetNow.y - 20, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
    await waitFor('reader follows from its new place', () => nearPlace(documentRect(app), { x: wanted.x - 30, y: wanted.y - 20 }));

    step('Leaving stealth mode from the framed reader brings the normal, opaque window back');
    place = documentRect(app);
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_TOGGLE, 0);
    await waitFor('normal window', () => isNormal(app.frame, pdf));
    assert.equal(ownerOf(app.frame), 0, 'no longer owned');
    documentNow = documentRect(app);
    console.log(`  document ${JSON.stringify(place)} -> ${JSON.stringify(documentNow)}`);
    assert.ok(near(documentNow, place), 'the document is where the reader was');
    await sleep(1500);
    stats = examine(capture(documentNow));
    assert.ok(stats.backgroundShare < 0.01, 'the window behind does not show through');

    step('Entering stealth mode again keeps the window frame');
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_TOGGLE, 0);
    await waitFor('framed stealth again', () => isFramedStealth(app.frame));
    await waitForAttachment('attached again', app, target, dir);

    step('Stealth mode with a window frame resumes after a restart');
    place = documentRect(app);
    await quit(app);
    app = await launchSumatra(exe, pdf, true);
    await waitFor('framed stealth resumed', () => isFramedStealth(app.frame));
    await waitForAttachment('attached after the restart', app, target, dir);
    console.log(`  before quitting ${JSON.stringify(place)}, after restarting ${JSON.stringify(documentRect(app))}`);
    assert.ok(nearPlace(documentRect(app), place), 'same place');

    step('The dialog and the menus are in the language of SumatraPDF');
    await quit(app);
    // Chinese, with the menu bar shown
    setSumatraSettings(dir, { UiLanguage: 'cn', UseTabs: 'false' });
    app = await launchSumatra(exe, pdf, true);
    await waitFor('framed stealth resumed', () => isFramedStealth(app.frame));
    dialog = await openSettingsDialog(app);
    assert.equal(title(dialog), '隐身模式设置');
    assert.ok(childWithText(dialog, /^显示窗口外框（标题只显示 SumatraPDF）$/), 'the window frame option in Chinese');
    win32.PostMessageW(dialog, WM_COMMAND, IDCANCEL, 0);
    await waitFor('dialog closed', () => !win32.IsWindow(dialog));
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_FRAME, 0);
    await waitFor('the window frame turned off in the menu', () => isStealth(app.frame));
    await waitFor('ShowFrame off', () => /^ShowFrame = false$/m.test(settingsText(dir)));
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_STEALTH_TOGGLE, 0);
    await waitFor('normal window', () => isNormal(app.frame, pdf));
    const menu = await waitFor('menu bar', () => Number(win32.GetMenu(app.frame)));
    assert.equal(menuText(menu, CMD_STEALTH_TOGGLE), '隐身模式\tCtrl+Alt+S');
    assert.equal(menuText(menu, CMD_STEALTH_SETTINGS), '隐身模式设置(&S)...');
    win32.PostMessageW(app.frame, WM_COMMAND, CMD_CHECK_UPDATE, 0);
    await waitFor('the update notice in Chinese', () => childWithText(app.frame, /不检查更新/));
  } finally {
    if (app && win32.IsWindow(app.frame)) await quit(app).catch(() => app.child.kill());
    if (win32.IsWindow(target.hwnd)) win32.PostMessageW(target.hwnd, WM_CLOSE, 0, 0);
    await Promise.race([target.exited, sleep(5000)]);
  }
  console.log('\nStealth mode tests passed.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
