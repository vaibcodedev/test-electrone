import { spawn } from 'child_process'
import { app, shell } from 'electron'
import { log } from '../core/logger'
import type { Outside } from '../core/outside'
import { openChromeExtensions } from './browser-launcher'
import type { SshTerminalDeps } from './ssh-terminal'
import { hiddenWindows } from './test-windows'

/** The port plus what «Відкрити в терміналі» (SshTerminal) is built with. */
export interface SystemOutside extends Outside {
  readonly ssh: Partial<SshTerminalDeps>
}

const real: SystemOutside = {
  openExternal: (url) => shell.openExternal(url),
  openPath: (path) => shell.openPath(path),
  showItemInFolder: (path) => shell.showItemInFolder(path),
  openChromeExtensions: () => openChromeExtensions(),
  runDetached: (command, onFail) => {
    // One command string: args + shell:true is deprecated (DEP0190). The caller quotes and checks its parts.
    const child = spawn(command, {
      shell: true,
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    })
    child.on('error', () => onFail?.())
    child.on('exit', (code) => code && code !== 0 && onFail?.())
    child.unref()
  },
  ssh: {}
}

/**
 * Automated runs: nothing leaves the app — each request is only reported (an audit run once opened
 * chrome://extensions in the person's own Chrome). The log gets the action, never its address or path.
 */
export function silentOutside(report: (action: string, target: string) => void): SystemOutside {
  const note = (action: string, target: string): void => {
    log.info(`[outside] skipped in a test run: ${action}`)
    report(action, target)
  }
  return {
    openExternal: async (url) => note('openExternal', url),
    openPath: async (path) => {
      note('openPath', path)
      return ''
    },
    showItemInFolder: (path) => note('showItemInFolder', path),
    openChromeExtensions: async () => {
      note('openChromeExtensions', '')
      return true
    },
    runDetached: (command) => note('runDetached', command),
    ssh: {
      spawn: async (request) => {
        note('terminal', request.file)
        return request.waitExit ? 0 : null
      }
    }
  }
}

/**
 * The real world, or silence for an unpackaged automated run (the same condition that keeps its windows off screen).
 * The e2e suite listens to the app's `vault:outside` event to see what was asked.
 */
export const createOutside = (): SystemOutside =>
  hiddenWindows()
    ? silentOutside((action, target) => void app.emit('vault:outside', action, target))
    : real
