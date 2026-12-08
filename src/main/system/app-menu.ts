import { app, Menu } from 'electron'

/**
 * The installed Vault has no Electron default menu: its hidden «View» gave Ctrl+R (reload in the middle of an edit),
 * Ctrl+Shift+R and Ctrl+Shift+I (DevTools with the full `window.vault` API). Only what a person uses stays, as
 * accelerators of an invisible menu (the window has no menu bar): zoom, full screen and the editing keys. Copying
 * and pasting in fields is Chromium's own on Windows, the edit roles keep it on macOS. `npm run dev` keeps the
 * default menu.
 */
export function applyAppMenu(): void {
  if (!app.isPackaged) return
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'editMenu' },
      {
        label: 'Вигляд',
        submenu: [
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { type: 'separator' },
          { role: 'togglefullscreen' }
        ]
      },
      { role: 'windowMenu' }
    ])
  )
}
