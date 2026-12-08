/**
 * Files the system would run rather than show: programs, scripts, shortcuts, installers, registry and settings
 * files. An attachment can come from anywhere (a client's archive, a page saved by the extension): «Відкрити» must
 * not start one with a double-click's worth of trust. Main refuses them; the renderer offers «Показати в папці».
 */
const EXECUTABLE = new Set(
  [
    // Programs and installers
    'exe com scr pif cpl msi msp mst msc appx appxbundle msix msixbundle application appref-ms gadget diagcab',
    'jar xll xbap',
    // Scripts
    'bat cmd ps1 psm1 psd1 ps1xml psc1 vb vbs vbe js jse mjs cjs ws wsf wsh wsc hta sct sh bash command py pyw',
    'pl rb',
    // Shortcuts and system files that run or change something
    'lnk url website scf reg inf chm settingcontent-ms library-ms searchconnector-ms app workflow desktop'
  ]
    .join(' ')
    .split(' ')
)

/** Extension of a path or file name, lower-case, without the dot; trailing dots and spaces dropped as Windows does. */
function extOf(name: string): string {
  const clean = name.replace(/[. ]+$/, '')
  const base = clean.slice(Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\')) + 1)
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : ''
}

/** True when opening this file would run it (by its extension). */
export function isExecutableFile(name: string): boolean {
  return EXECUTABLE.has(extOf(name))
}

export const EXECUTABLE_FILE_MESSAGE =
  'Vault не відкриває програми й скрипти з вкладень — так шкідливий файл не запуститься випадково. Якщо файлу довіряєте, покажіть його в папці й запустіть звідти.'
