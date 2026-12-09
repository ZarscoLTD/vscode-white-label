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

## Settings
| Setting | What it does |
|---|---|
| `whiteLabel.name` | The name to show (for example "Zars Code") |
| `whiteLabel.icon` | A PNG for the window and launcher icon (optional) |
| `whiteLabel.launcher` | Use the name and icon for the app launcher / Start menu entry |
| `whiteLabel.statusBar` | Show the name in the status bar |

## Commands
- **White Label: About this editor** - what is applied now.
- **White Label: Put the name inside the app** - About and menus (admin password, then restart).
- **White Label: Apply name and icon again** - after a VS Code update.
- **White Label: Put the original VS Code name and icon back** - undo everything.

## Requirements
VS Code 1.80 or newer on Linux, Windows or macOS. Changing the name inside the app needs the computer's admin password.

## Support
https://insights.zarsx.in/contact. Made by Zars Company (ZARSCO).
