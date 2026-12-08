// White Label (owner 2026-12-08: "VS Code ka naam apne hisab se, white label - Zars Code"): the extension does all of it.
//  1. window title: the app name in it becomes yours (live)
//  2. app launcher / menu entry: your name and icon (Linux: a per-user launcher copy; Windows: a Start menu shortcut)
//  3. status bar: your name, click = About
//  4. inside the app (About box, menus): the app's product.json gets your name - needs your admin password and a restart,
//     asked once with a button; after a VS Code update it offers to put it back. "Restore" puts everything back.
const vscode = require('vscode');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

let ctx = null;
let bar = null;
const MARK = 'X-White-Label=zarsx';
const TITLE_TAIL = '${dirty}${activeEditorShort}${separator}${rootName}${separator}${profileName}${separator}';

const cfg = () => vscode.workspace.getConfiguration('whiteLabel');
const brand = () => (cfg().get('name') || 'Zars Code').trim() || 'Zars Code';
function iconFile() {
  const own = (cfg().get('icon') || '').trim();
  return own && fs.existsSync(own) ? own : path.join(ctx.extensionPath, 'icon.png');
}
const productPath = () => path.join(vscode.env.appRoot, 'product.json');
const readProduct = () => JSON.parse(fs.readFileSync(productPath(), 'utf8'));

// ---------- 1. window title ----------
async function applyTitle(name) {
  const win = vscode.workspace.getConfiguration('window');
  const now = win.inspect('title').globalValue;
  const ours = ctx.globalState.get('wl.title');
  const want = TITLE_TAIL + name;
  if (!now || now === ours) { // never over a title the user wrote himself
    await win.update('title', want, vscode.ConfigurationTarget.Global);
    await ctx.globalState.update('wl.title', want);
  }
}
async function restoreTitle() {
  const win = vscode.workspace.getConfiguration('window');
  if (win.inspect('title').globalValue === ctx.globalState.get('wl.title')) await win.update('title', undefined, vscode.ConfigurationTarget.Global);
  await ctx.globalState.update('wl.title', undefined);
}

// ---------- 2. launcher ----------
function linuxLauncher() {
  const exe = path.resolve(vscode.env.appRoot, '..', '..', 'code'); // /usr/share/code/code
  const dirs = ['/usr/share/applications', '/usr/local/share/applications', '/var/lib/flatpak/exports/share/applications', '/var/lib/snapd/desktop/applications'];
  for (const d of dirs) {
    let list = [];
    try { list = fs.readdirSync(d).filter((f) => f.endsWith('.desktop')); } catch (e) { continue; }
    for (const f of list) {
      const p = path.join(d, f);
      let txt = '';
      try { txt = fs.readFileSync(p, 'utf8'); } catch (e) { continue; }
      if (/UrlHandler|url-handler/i.test(f)) continue;
      if (txt.includes(exe) || (/^Exec=.*\bcode\b/m.test(txt) && /StartupWMClass=(com\.microsoft\.VSCode|Code)/m.test(txt))) return { file: f, txt };
    }
  }
  return null;
}
function applyLauncher(name) {
  if (!cfg().get('launcher')) return removeLauncher();
  if (process.platform === 'linux') {
    const sys = linuxLauncher();
    if (!sys) return;
    const iconDir = path.join(os.homedir(), '.local', 'share', 'icons');
    fs.mkdirSync(iconDir, { recursive: true });
    const icon = path.join(iconDir, 'white-label-editor.png');
    fs.copyFileSync(iconFile(), icon);
    let txt = sys.txt.split('\n').filter((l) => !/^(Name|GenericName|Comment)\[/.test(l) && l !== MARK).join('\n');
    let first = true;
    txt = txt.replace(/^Name=.*$/gm, (m) => { if (first) { first = false; return 'Name=' + name; } return m; }); // the app name; the "New Empty Window" action keeps its name
    txt = txt.replace(/^Icon=.*$/gm, 'Icon=' + icon);
    txt = txt.replace(/^Keywords=(.*)$/m, (m, k) => 'Keywords=' + k + (k.endsWith(';') ? '' : ';') + name.replace(/;/g, '') + ';');
    txt = txt.replace('[Desktop Entry]', '[Desktop Entry]\n' + MARK);
    const dir = path.join(os.homedir(), '.local', 'share', 'applications');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, sys.file), txt);
    cp.exec(`update-desktop-database "${dir}"`, () => {});
  } else if (process.platform === 'win32') {
    const exe = path.resolve(vscode.env.appRoot, '..', '..', 'Code.exe');
    const lnk = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', name.replace(/[\\/:*?"<>|]/g, '') + '.lnk');
    const ps = `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk.replace(/'/g, "''")}');$s.TargetPath='${exe.replace(/'/g, "''")}';$s.Description='${name.replace(/'/g, "''")}';$s.Save()`;
    cp.execFile('powershell.exe', ['-NoProfile', '-Command', ps], () => {});
    ctx.globalState.update('wl.lnk', lnk);
  }
}
function removeLauncher() {
  if (process.platform === 'linux') {
    const dir = path.join(os.homedir(), '.local', 'share', 'applications');
    let list = [];
    try { list = fs.readdirSync(dir); } catch (e) { return; }
    for (const f of list) {
      const p = path.join(dir, f);
      try { if (f.endsWith('.desktop') && fs.readFileSync(p, 'utf8').includes(MARK)) fs.unlinkSync(p); } catch (e) { /* not ours */ }
    }
    cp.exec(`update-desktop-database "${dir}"`, () => {});
  } else if (process.platform === 'win32') {
    const lnk = ctx.globalState.get('wl.lnk');
    if (lnk) try { fs.unlinkSync(lnk); } catch (e) { /* gone */ }
  }
}

// ---------- 3. status bar ----------
function applyBar(name) {
  if (!cfg().get('statusBar')) { if (bar) bar.hide(); return; }
  if (!bar) { bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 10000); bar.command = 'whiteLabel.about'; ctx.subscriptions.push(bar); }
  bar.text = '$(zap) ' + name;
  bar.tooltip = 'About ' + name;
  bar.show();
}


// ---------- Linux: one admin step that also keeps the name after updates ----------
// /usr/local/lib/zars-white-label/apply.sh puts the name in product.json and the icon as the window icon; an apt hook runs it after
// every package update (a VS Code update brings back its own files). One password, once.
const LINUX_SETUP = `#!/bin/bash
set -e
NAME="$1"; ICON="$2"; APPROOT="$3"
mkdir -p /etc/zars-white-label /usr/local/lib/zars-white-label
python3 - "$NAME" "$ICON" "$APPROOT" <<'PY'
import json, sys
json.dump({"name": sys.argv[1], "icon": sys.argv[2], "appRoot": sys.argv[3]}, open("/etc/zars-white-label/config.json", "w"))
PY
if [ -n "$ICON" ] && [ -f "$ICON" ]; then cp "$ICON" /etc/zars-white-label/icon.png; fi
cat > /usr/local/lib/zars-white-label/apply.sh <<'SH'
#!/bin/bash
# White Label (zarsx): put the chosen name and icon back into VS Code (run by the apt hook after every update)
CFG=/etc/zars-white-label/config.json
[ -f "$CFG" ] || exit 0
python3 - <<'PY'
import json, os, shutil
c = json.load(open("/etc/zars-white-label/config.json"))
root = c.get("appRoot") or "/usr/share/code/resources/app"
p = os.path.join(root, "product.json")
if os.path.isfile(p):
    d = json.load(open(p))
    if not os.path.exists("/etc/zars-white-label/product.original.json"):
        json.dump({k: d[k] for k in ("nameShort", "nameLong") if k in d}, open("/etc/zars-white-label/product.original.json", "w"))
    if d.get("nameShort") != c["name"] or d.get("nameLong") != c["name"]:
        d["nameShort"] = d["nameLong"] = c["name"]
        json.dump(d, open(p, "w"), indent="\\t")
ico = os.path.join(root, "resources", "linux", "code.png")
mine = "/etc/zars-white-label/icon.png"
if os.path.isfile(mine) and os.path.isfile(ico):
    if not os.path.exists("/etc/zars-white-label/code.original.png"):
        shutil.copy(ico, "/etc/zars-white-label/code.original.png")
    shutil.copy(mine, ico)
PY
SH
chmod 755 /usr/local/lib/zars-white-label/apply.sh
echo 'DPkg::Post-Invoke { "if [ -x /usr/local/lib/zars-white-label/apply.sh ]; then /usr/local/lib/zars-white-label/apply.sh || true; fi"; };' > /etc/apt/apt.conf.d/99zars-white-label
/usr/local/lib/zars-white-label/apply.sh
`;

const LINUX_REMOVE = `#!/bin/bash
python3 - <<'PY'
import json, os, shutil
c = json.load(open("/etc/zars-white-label/config.json")) if os.path.exists("/etc/zars-white-label/config.json") else {}
root = c.get("appRoot") or "/usr/share/code/resources/app"
p = os.path.join(root, "product.json")
o = "/etc/zars-white-label/product.original.json"
if os.path.isfile(p) and os.path.isfile(o):
    d = json.load(open(p)); d.update(json.load(open(o))); json.dump(d, open(p, "w"), indent="\\t")
ico = os.path.join(root, "resources", "linux", "code.png")
if os.path.isfile("/etc/zars-white-label/code.original.png") and os.path.isfile(ico):
    shutil.copy("/etc/zars-white-label/code.original.png", ico)
PY
rm -f /etc/apt/apt.conf.d/99zars-white-label
rm -rf /usr/local/lib/zars-white-label /etc/zars-white-label
`;

function runAdminScript(script, args) {
  const tmp = path.join(os.tmpdir(), 'zars-white-label-' + Date.now() + '.sh');
  fs.writeFileSync(tmp, script, { mode: 0o700 });
  return new Promise((resolve, reject) => cp.execFile('pkexec', ['bash', tmp, ...args], (err, out, errout) => {
    try { fs.unlinkSync(tmp); } catch (e) { /* gone */ }
    err ? reject(new Error(errout || err.message)) : resolve();
  }));
}

// ---------- 4. inside the app ----------
const NAME_KEYS = ['nameShort', 'nameLong', 'win32NameVersion', 'win32DirName', 'darwinProfileName'];
function originalFile() { return path.join(ctx.globalStorageUri.fsPath, 'product.original.json'); }

function writeAsAdmin(target, content) {
  const tmp = path.join(os.tmpdir(), 'white-label-product-' + Date.now() + '.json');
  fs.writeFileSync(tmp, content);
  return new Promise((resolve, reject) => {
    try { fs.writeFileSync(target, content); try { fs.unlinkSync(tmp); } catch (e) {} return resolve(); } catch (e) { /* needs admin */ }
    let cmd, args;
    if (process.platform === 'linux') { cmd = 'pkexec'; args = ['cp', tmp, target]; }
    else if (process.platform === 'win32') { cmd = 'powershell.exe'; args = ['-NoProfile', '-Command', `Start-Process -Verb RunAs -Wait powershell -ArgumentList '-NoProfile','-Command',"Copy-Item -Force '${tmp}' '${target}'"`]; }
    else if (process.platform === 'darwin') { cmd = 'osascript'; args = ['-e', `do shell script "cp '${tmp}' '${target}'" with administrator privileges`]; }
    cp.execFile(cmd, args, (err) => { try { fs.unlinkSync(tmp); } catch (e) {} err ? reject(err) : resolve(); });
  });
}

// The editor keeps settings, accounts and extension data in a folder named after the app (Linux ~/.config/<name>, Windows
// %APPDATA%\\<name>, mac ~/Library/Application Support/<name>). A new name would start with an empty folder, so the new
// folder is made a link to the current one before the name changes: everything stays where it is.
function keepDataFolder(name) {
  const current = path.resolve(ctx.globalStorageUri.fsPath, '..', '..', '..'); // <data>/User/globalStorage/<ext>
  const target = path.join(path.dirname(current), name);
  if (path.basename(current) === name || fs.existsSync(target)) return true;
  try {
    fs.symlinkSync(current, target, process.platform === 'win32' ? 'junction' : 'dir');
    return true;
  } catch (e) {
    vscode.window.showErrorMessage('White Label: could not keep the settings folder (' + e.message + '); the name was not changed.');
    return false;
  }
}

async function applyInApp(silent) {
  const name = brand();
  let prod;
  try { prod = readProduct(); } catch (e) { return vscode.window.showErrorMessage('White Label: cannot read the app files (' + e.message + ').'); }
  if (prod.nameLong === name && prod.nameShort === name && !(process.platform === 'linux' && ctx.globalState.get('wl.icon') !== iconFile())) { if (!silent) vscode.window.showInformationMessage(name + ' is already the name inside the app.'); return; }
  fs.mkdirSync(ctx.globalStorageUri.fsPath, { recursive: true });
  if (!fs.existsSync(originalFile()) || JSON.parse(fs.readFileSync(originalFile(), 'utf8')).nameLong === undefined) {
    const keep = {}; for (const k of NAME_KEYS) if (prod[k] !== undefined) keep[k] = prod[k];
    if (keep.nameLong && keep.nameLong !== name) fs.writeFileSync(originalFile(), JSON.stringify(keep));
  }
  if (!keepDataFolder(name)) return;
  for (const k of ['nameShort', 'nameLong']) prod[k] = name;
  if (prod.win32NameVersion) prod.win32NameVersion = name;
  try {
    if (process.platform === 'linux') await runAdminScript(LINUX_SETUP, [name, iconFile(), vscode.env.appRoot]); // also keeps it after updates
    else await writeAsAdmin(productPath(), JSON.stringify(prod, null, '\t'));
  } catch (e) {
    return vscode.window.showWarningMessage('White Label: the name inside the app was not changed (the admin password was not given).');
  }
  await ctx.globalState.update('wl.inApp', name);
  await ctx.globalState.update('wl.icon', iconFile());
  const go = await vscode.window.showInformationMessage(`${name} is set inside the app. Close and open the editor once to see it in About and the menus.`, 'Close the editor now', 'Later');
  if (go === 'Close the editor now') vscode.commands.executeCommand('workbench.action.quit');
}

async function restore() {
  await restoreTitle();
  removeLauncher();
  if (bar) bar.hide();
  if (process.platform === 'linux' && fs.existsSync('/etc/zars-white-label/config.json')) {
    try { await runAdminScript(LINUX_REMOVE, []); } catch (e) { vscode.window.showWarningMessage('White Label: the original name inside the app could not be put back (admin password needed).'); }
  } else if (fs.existsSync(originalFile())) {
    try {
      const prod = readProduct();
      Object.assign(prod, JSON.parse(fs.readFileSync(originalFile(), 'utf8')));
      await writeAsAdmin(productPath(), JSON.stringify(prod, null, '\t'));
    } catch (e) { vscode.window.showWarningMessage('White Label: the original name inside the app could not be put back (admin password needed).'); }
  }
  await ctx.globalState.update('wl.inApp', undefined);
  await cfg().update('statusBar', false, vscode.ConfigurationTarget.Global);
  vscode.window.showInformationMessage('The original VS Code name and icon are back. Close and open the editor once to see it everywhere.');
}

async function applyAll() {
  const name = brand();
  await applyTitle(name);
  try { applyLauncher(name); } catch (e) { /* launcher is a bonus */ }
  applyBar(name);
}

async function activate(context) {
  ctx = context;
  context.subscriptions.push(
    vscode.commands.registerCommand('whiteLabel.about', () => vscode.window.showInformationMessage(`${brand()}\nBased on Visual Studio Code ${vscode.version}`, { modal: true })),
    vscode.commands.registerCommand('whiteLabel.applyInApp', () => applyInApp(false)),
    vscode.commands.registerCommand('whiteLabel.restore', restore),
    vscode.commands.registerCommand('whiteLabel.reapply', async () => { await applyAll(); vscode.window.showInformationMessage(brand() + ': name and icon applied.'); }),
    vscode.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration('whiteLabel')) {
        const old = ctx.globalState.get('wl.title');
        if (old) { const win = vscode.workspace.getConfiguration('window'); if (win.inspect('title').globalValue === old) await win.update('title', undefined, vscode.ConfigurationTarget.Global); await ctx.globalState.update('wl.title', undefined); }
        await applyAll();
        if (ctx.globalState.get('wl.inApp') && ctx.globalState.get('wl.inApp') !== brand()) applyInApp(true);
      }
    }),
  );
  await applyAll();
  // the name inside the app: asked once; after a VS Code update (which brings back its own files) offered again
  let prod = null;
  try { prod = readProduct(); } catch (e) { /* unreadable */ }
  // a new icon (e.g. the extension brought a new logo) after the name was already put inside: refresh the window icon too
  if (prod && prod.nameLong === brand() && ctx.globalState.get('wl.inApp') && ctx.globalState.get('wl.icon') !== iconFile()) { applyInApp(true); return; }
  if (prod && prod.nameLong !== brand()) {
    const asked = ctx.globalState.get('wl.asked.v2');
    const updated = !!ctx.globalState.get('wl.inApp');
    if (!asked || updated) {
      await ctx.globalState.update('wl.asked.v2', true);
      if (updated) { applyInApp(true); return; } // it stays: put back by itself after an update
      const pick = await vscode.window.showInformationMessage(`Make it "${brand()}" everywhere - also inside the app (About box, menus, window icon) and keep it after updates? Asks for your admin password once.`, 'Yes, everywhere', 'Not now');
      if (pick === 'Yes, everywhere') applyInApp(false);
    }
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
