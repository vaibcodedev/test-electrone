import { existsSync, statSync } from 'fs'
import { join } from 'path'
import { eq } from 'drizzle-orm'
import type { DepsReport } from '@shared/domain/dev-deps'
import { devProjects } from '../../db/schema'
import type { Orm } from '../../db/client'
import type { NpmProbe } from '../../core/npm-probe'
import { now, UserError } from '../../core/util'
import { DEPS_ERRORS, parseAudit, parseOutdated } from './deps-parse'

/**
 * «Перевірити залежності»: `npm outdated --json` and `npm audit --json` side by side in the project folder (its path
 * comes from the database, never from the renderer), the result stored on the project with its date. One check per
 * project at a time: a second click waits for the first. Nothing is installed or changed.
 */
export class DepsCheck {
  private readonly inflight = new Map<string, Promise<DepsReport>>()

  constructor(
    private readonly db: () => Orm,
    private readonly probe: NpmProbe
  ) {}

  check(project: { id: string; path: string }): Promise<DepsReport> {
    const running = this.inflight.get(project.id)
    if (running) return running
    const job = this.run(project).finally(() => this.inflight.delete(project.id))
    this.inflight.set(project.id, job)
    return job
  }

  private async run({ id, path }: { id: string; path: string }): Promise<DepsReport> {
    // cmd.exe can't stand in a network folder (it would fall back to C:\Windows and check that).
    if (process.platform === 'win32' && /^[\\/]{2}/.test(path))
      throw new UserError('Перевірка залежностей не працює з мережевими папками.')
    const pkg = join(path, 'package.json')
    if (!existsSync(pkg) || !statSync(pkg).isFile()) throw new UserError(DEPS_ERRORS.noPackage)
    const [outdatedRun, auditRun] = await Promise.all([
      this.probe.run(path, 'outdated'),
      this.probe.run(path, 'audit')
    ])
    const outdated = parseOutdated(outdatedRun)
    const audit = parseAudit(auditRun)
    // Both failed for the same reason (no npm, no network): said once, the last good result stays.
    if (outdated.error && audit.error && outdated.error === audit.error)
      throw new UserError(outdated.error)
    const report: DepsReport = {
      checkedAt: now(),
      outdated: outdated.outdated,
      outdatedError: outdated.error,
      vulnerabilities: audit.vulnerabilities,
      auditError: audit.error
    }
    // Not an edit of the project: updatedAt stays.
    this.db().update(devProjects).set({ depsReport: report }).where(eq(devProjects.id, id)).run()
    return report
  }
}
