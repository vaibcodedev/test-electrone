import { readFileSync } from 'fs'
import { join } from 'path'
import { log } from '../core/logger'
import type { NpmCommand, NpmProbe } from '../core/npm-probe'
import { realNpmProbe } from './npm-real'
import { automatedRun } from './test-windows'

const FAKE: Record<NpmCommand, unknown> = {
  outdated: {
    react: { current: '18.3.1', wanted: '18.3.1', latest: '19.2.0' },
    vite: { current: '7.0.4', wanted: '7.1.3', latest: '7.1.3' },
    zod: { current: '4.0.1', wanted: '4.0.5', latest: '4.0.5' }
  },
  audit: {
    auditReportVersion: 2,
    vulnerabilities: {},
    metadata: { vulnerabilities: { info: 0, low: 0, moderate: 1, high: 1, critical: 1, total: 3 } }
  }
}

/** `"vaultFakeNpm": "clean"`: nothing outdated, nothing vulnerable. */
const CLEAN: Record<NpmCommand, unknown> = {
  outdated: {},
  audit: {
    metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 } }
  }
}

/**
 * Automated runs (e2e, screenshots) never start npm: no network, the same answer every time. A project whose
 * package.json says `"vaultFakeNpm": "offline"` gets npm's «no network» error, `"clean"` — nothing to update.
 */
const fakeProbe: NpmProbe = {
  run: async (cwd, command) => {
    log.info(`[deps] npm ${command} skipped in a test run`)
    let mode = ''
    try {
      const pkg = readFileSync(join(cwd, 'package.json'), 'utf8')
      mode = /"vaultFakeNpm"\s*:\s*"(\w+)"/.exec(pkg)?.[1] ?? ''
    } catch {
      // No package.json: the caller has refused already.
    }
    const data =
      mode === 'offline'
        ? { error: { code: 'ENOTFOUND', summary: 'request failed' } }
        : (mode === 'clean' ? CLEAN : FAKE)[command]
    return { stdout: JSON.stringify(data), code: 1, failure: null }
  }
}

/** The same condition as other automated-run fakes: an unpackaged build started with VAULT_NO_NOTIFY. */
export const createNpmProbe = (): NpmProbe =>
  automatedRun() ? fakeProbe : realNpmProbe({ env: process.env })
