// Electron main for scripts/build-app-icons.mjs: draws one SVG at several sizes into transparent PNGs.
// Env: R_SVG (svg file), R_SIZES (comma list), R_OUT (folder); writes <R_OUT>/<size>.png.
import { app, BrowserWindow } from 'electron'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

app.disableHardwareAcceleration()
// Screen scaling (125 %) would make every PNG larger than asked: draw at 1 CSS pixel = 1 pixel.
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.whenReady().then(async () => {
  const svg = fs.readFileSync(process.env.R_SVG, 'utf8')
  const page = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vault-icon-')), 'page.html')
  const win = new BrowserWindow({
    width: 64,
    height: 64,
    show: false,
    transparent: true,
    frame: false,
    useContentSize: true,
    enableLargerThanScreen: true
  })
  for (const size of process.env.R_SIZES.split(',').map(Number)) {
    win.setContentSize(size, size)
    const sized = svg.replace('<svg', `<svg width="${size}" height="${size}"`)
    fs.writeFileSync(
      page,
      `<html><body style="margin:0;background:transparent;overflow:hidden">${sized}</body></html>`
    )
    await win.loadFile(page)
    await new Promise((resolve) => setTimeout(resolve, 250))
    const image = await win.webContents.capturePage({ x: 0, y: 0, width: size, height: size })
    fs.writeFileSync(path.join(process.env.R_OUT, `${size}.png`), image.toPNG())
  }
  app.quit()
})
