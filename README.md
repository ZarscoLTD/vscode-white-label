# White Label - name your editor

Give your own copy of VS Code your company's name and icon (for example "Zars Code"): window title, app launcher / Start menu
entry, and - if you allow it with your admin password - the name inside the app (About, menus) and the window icon.

## How to use
1. Settings > White Label: set **Name** and (optional) **Icon** (a PNG).
2. The window title and launcher change at once.
3. Command **White Label: Put the name inside the app** changes the app's own files (asks for the admin password, then restart).
4. Command **White Label: Put the original VS Code name and icon back** undoes everything.

## Your settings are kept
VS Code keeps settings, accounts and extension data in a folder named after the app. Before a new name is applied, the
extension links the new folder name to your existing folder, so nothing looks empty after the rename.

## Please read
- After the name inside the app is changed, VS Code may say "Your installation appears to be corrupt". That is only VS
  Code noticing its files changed; choose "Don't show again" or use the restore command.
- VS Code updates bring the original name back; on Linux an apt hook puts your name back after every update.
- This changes only your own installation on your own computer. VS Code is a Microsoft product and its licence and
  trademarks do not allow giving a renamed VS Code to others. To ship an editor under your own brand to other people, build
  it from the open-source Code-OSS (as VSCodium does).

## Install
Marketplace / Open VSX: search "White Label - name your editor". From a file:
`code --install-extension white-label-1.2.0.vsix` or Extensions view > ... > Install from VSIX.

## Build
`npx @vscode/vsce package` (offline fallback: `python3 build.py`).
