/**
 * «Перевірити залежності»: what `npm outdated --json` and `npm audit --json` print in different npm versions and
 * states (nothing outdated, workspaces, warnings before the JSON, no network, no lockfile, garbage), the npm.cmd
 * lookup that never takes the project's own folder, and the check on a real database (the result is stored).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import type { NpmRun } from '@main/core/npm-probe'
import {
  DEPS_ERRORS,
  parseAudit,
  parseOutdated,
  updateKind
} from '@main/domains/dev-projects/deps-parse'
import { findNpmCmd } from '@main/system/npm-probe'
import { openVault, type Vault } from './support/vault'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const ok = (data: unknown, code = 1): NpmRun => ({
  stdout: JSON.stringify(data),
  code,
  failure: null
})

describe('updateKind', () => {
  it('names the first number that differs', () => {
    expect(updateKind('18.3.1', '19.0.0')).toBe('major')
    expect(updateKind('7.0.4', '7.1.3')).toBe('minor')
    expect(updateKind('4.0.1', '4.0.5')).toBe('patch')
    expect(updateKind('1.0.0-beta.1', '1.0.0')).toBe('patch')
    expect(updateKind('v2.0.0', '3.0.0')).toBe('major')
  })

  it('anything but x.y.z is «other»', () => {
    expect(updateKind(null, '1.0.0')).toBe('other')
    expect(updateKind('1.0.0', 'git')).toBe('other')
    expect(updateKind('linked', '1.0.0')).toBe('other')
  })
})

describe('parseOutdated', () => {
  it('nothing outdated: `{}`, or nothing printed at all', () => {
    expect(parseOutdated(ok({}, 0))).toEqual({ outdated: [], error: null })
    expect(parseOutdated({ stdout: '', code: 0, failure: null })).toEqual({
      outdated: [],
      error: null
    })
  })

  it('reads the packages (exit code 1 is no error), major first, then by name', () => {
    const r = parseOutdated(
      ok({
        zod: {
          current: '4.0.1',
          wanted: '4.0.5',
          latest: '4.0.5',
          location: 'C:\\p\\node_modules\\zod'
        },
        vite: { current: '7.0.4', wanted: '7.1.3', latest: '7.1.3' },
        react: { current: '18.3.1', wanted: '18.3.1', latest: '19.2.0' },
        left: { wanted: '1.2.0', latest: '1.2.0' }
      })
    )
    expect(r.error).toBeNull()
    expect(r.outdated).toEqual([
      { name: 'react', current: '18.3.1', wanted: '18.3.1', latest: '19.2.0', kind: 'major' },
      { name: 'vite', current: '7.0.4', wanted: '7.1.3', latest: '7.1.3', kind: 'minor' },
      { name: 'zod', current: '4.0.1', wanted: '4.0.5', latest: '4.0.5', kind: 'patch' },
      // In package.json, not installed.
      { name: 'left', current: null, wanted: '1.2.0', latest: '1.2.0', kind: 'other' }
    ])
  })

  it('workspaces: a package per dependent becomes one row per installed version', () => {
    const r = parseOutdated(
      ok({
        lodash: [
          { current: '4.17.20', wanted: '4.17.21', latest: '4.17.21', dependent: 'a' },
          { current: '4.17.20', wanted: '4.17.21', latest: '4.17.21', dependent: 'b' },
          { current: '3.10.1', wanted: '3.10.1', latest: '4.17.21', dependent: 'c' }
        ]
      })
    )
    expect(r.outdated?.map((p) => [p.current, p.kind])).toEqual([
      ['3.10.1', 'major'],
      ['4.17.20', 'patch']
    ])
  })

  it('a warning line before the JSON (old npm) is skipped', () => {
    const r = parseOutdated({
      stdout:
        'npm WARN config global `--global` is deprecated\n{"a":{"current":"1.0.0","wanted":"1.0.1","latest":"1.0.1"}}',
      code: 1,
      failure: null
    })
    expect(r.outdated?.[0]).toMatchObject({ name: 'a', kind: 'patch' })
  })

  it('npm’s errors become a Ukrainian message without npm’s own words', () => {
    const offline = parseOutdated(
      ok({
        error: {
          code: 'ENOTFOUND',
          summary: 'request to https://registry.example/react failed',
          detail: 'C:\\Users\\me\\AppData\\npm-cache\\_logs'
        }
      })
    )
    expect(offline).toEqual({ outdated: null, error: DEPS_ERRORS.network })
    expect(parseOutdated(ok({ error: { code: 'E401', summary: 'token abc' } })).error).toBe(
      DEPS_ERRORS.auth
    )
    expect(
      parseOutdated(ok({ error: { code: null, summary: 'getaddrinfo EAI_AGAIN' } })).error
    ).toBe(DEPS_ERRORS.network)
    const other = parseOutdated(ok({ error: { code: 'EJSONPARSE', summary: 'in C:\\secret' } }))
    expect(other.error).toBe('npm завершився з помилкою (EJSONPARSE).')
    const odd = parseOutdated(ok({ error: { code: 'weird code C:\\x', summary: '' } }))
    expect(odd.error).toBe('npm завершився з помилкою.')
  })

  it('the run itself failed: no npm, too long, too much', () => {
    const fail = (failure: NpmRun['failure']): string | null =>
      parseOutdated({ stdout: '', code: null, failure }).error
    expect(fail('missing')).toBe(DEPS_ERRORS.missing)
    expect(fail('timeout')).toBe(DEPS_ERRORS.timeout)
    expect(fail('too-big')).toBe(DEPS_ERRORS.tooBig)
  })

  it('anything else is «незрозуміла відповідь»', () => {
    for (const stdout of ['not json', '[1,2]', '{"a":{"current":5}}', ''])
      expect(parseOutdated({ stdout, code: 1, failure: null })).toEqual({
        outdated: null,
        error: DEPS_ERRORS.garbled
      })
  })
})

describe('parseAudit', () => {
  it('npm 7+: the counts and the total from metadata', () => {
    const r = parseAudit(
      ok({
        auditReportVersion: 2,
        vulnerabilities: { x: { severity: 'critical' } },
        metadata: {
          vulnerabilities: { info: 0, low: 2, moderate: 1, high: 1, critical: 1, total: 5 }
        }
      })
    )
    expect(r).toEqual({
      vulnerabilities: { critical: 1, high: 1, moderate: 1, low: 2, info: 0, total: 5 },
      error: null
    })
  })

  it('npm 6: no total — the sum; a clean project — zeros', () => {
    const r = parseAudit(
      ok({
        advisories: {},
        metadata: { vulnerabilities: { info: 1, low: 0, moderate: 0, high: 2, critical: 0 } }
      })
    )
    expect(r.vulnerabilities).toMatchObject({ high: 2, total: 3 })
    expect(parseAudit(ok({ metadata: { vulnerabilities: {} } }, 0)).vulnerabilities?.total).toBe(0)
  })

  it('no lockfile, no network, garbage', () => {
    expect(parseAudit(ok({ error: { code: 'ENOLOCK', summary: 'x' } })).error).toBe(
      DEPS_ERRORS.noLock
    )
    expect(parseAudit(ok({ error: { code: 'ECONNREFUSED' } })).error).toBe(DEPS_ERRORS.network)
    expect(parseAudit({ stdout: '{"metadata":1}', code: 1, failure: null }).error).toBe(
      DEPS_ERRORS.garbled
    )
  })
})

describe('findNpmCmd', () => {
  it('takes npm.cmd from an absolute PATH folder, never a relative one (the project folder)', () => {
    const root = mkdtempSync(join(tmpdir(), 'vault-npm-'))
    const nodeDir = join(root, 'nodejs')
    mkdirSync(nodeDir)
    writeFileSync(join(nodeDir, 'npm.cmd'), '@echo off')
    writeFileSync(join(root, 'npm.cmd'), '@echo off')
    expect(findNpmCmd(`.;;relative\\dir;${join(root, 'none')};"${nodeDir}"`)).toBe(
      join(nodeDir, 'npm.cmd')
    )
    expect(findNpmCmd('.')).toBeNull()
    expect(findNpmCmd(undefined)).toBeNull()
  })
})

describe('checkDeps on a database', () => {
  let v: Vault
  let dir: string
  beforeEach(() => {
    v = openVault()
    dir = mkdtempSync(join(tmpdir(), 'vault-deps-'))
  })
  afterEach(() => v.close())

  it('stores the result with its date; the project returns it', async () => {
    writeFileSync(join(dir, 'package.json'), '{"name":"x"}')
    const p = await v.api.devProjects.create({ name: 'Deps', path: dir })
    expect(p.deps).toBeNull()
    v.npmRuns = {
      outdated: ok({ react: { current: '18.0.0', wanted: '18.0.0', latest: '19.0.0' } }),
      audit: ok({ error: { code: 'ENOLOCK' } })
    }
    const report = await v.api.devProjects.checkDeps(p.id)
    expect(report.outdated?.map((x) => x.name)).toEqual(['react'])
    expect(report.vulnerabilities).toBeNull()
    expect(report.auditError).toBe(DEPS_ERRORS.noLock)
    const again = await v.api.devProjects.get(p.id)
    expect(again?.deps).toEqual(report)
    // Not an edit: the project keeps its updatedAt.
    expect(again?.updatedAt).toBe(p.updatedAt)
  })

  it('both commands failing alike is an error, and the last good result stays', async () => {
    writeFileSync(join(dir, 'package.json'), '{}')
    const p = await v.api.devProjects.create({ name: 'Offline', path: dir })
    await v.api.devProjects.checkDeps(p.id)
    const offline = ok({ error: { code: 'ENOTFOUND' } })
    v.npmRuns = { outdated: offline, audit: offline }
    await expect(v.api.devProjects.checkDeps(p.id)).rejects.toThrow(DEPS_ERRORS.network)
    expect((await v.api.devProjects.get(p.id))?.deps?.outdated).toEqual([])
  })

  it('no package.json — npm is not started', async () => {
    const p = await v.api.devProjects.create({ name: 'Empty', path: dir })
    const run = vi.fn()
    v.npmRuns = new Proxy(v.npmRuns, { get: (t, k) => (run(k), t[k as 'audit']) })
    await expect(v.api.devProjects.checkDeps(p.id)).rejects.toThrow(DEPS_ERRORS.noPackage)
    expect(run).not.toHaveBeenCalled()
  })
})
