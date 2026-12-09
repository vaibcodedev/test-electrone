/**
 * «Локальні проєкти»: local folders with package.json/git. Opens them in VS Code / Cursor / terminal, runs
 * package.json scripts with live logs (only scripts that exist in package.json — no arbitrary commands), reads git
 * status (git: services/git-client, processes: system/script-runner), gathers what is tied to the project (hub.ts)
 * and checks its dependencies with two fixed read-only npm commands (deps-check.ts).
 */

import { dialog, BrowserWindow } from 'electron'
import { existsSync, statSync } from 'fs'
import { and, asc, desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import type { DevProjectsApi } from '@shared/api'
import type { EntityRef } from '@shared/domain/common'
import {
  devProjectInputSchema,
  devProjectPatchSchema,
  openInSchema,
  runScriptSchema,
  type DevProject,
  type Editor,
  type RunningScript
} from '@shared/domain/dev'
import { linkManySchema } from '@shared/domain/dev-hub'
import { devProjects } from '../../db/schema'
import type { Orm } from '../../db/client'
import type { Outside } from '../../core/outside'
import type { NpmProbe } from '../../core/npm-probe'
import type { EntityDescriptor } from '../../core/registry'
import { newId, now, NotFoundError, UserError } from '../../core/util'
import { githubRepoOf, type GitClient } from '../../services/git-client'
import type { ScriptRunner } from '../../system/script-runner'
import type { TimerOwner } from '../../services/timer/timer-targets'
import { idArg, updateArgs, type ModuleContext } from '../context'
import { detectFramework, detectPm, readPackage } from './detect'
import { devProjectTimerOwner } from './timer-owner'
import { scanFolder, type ScanCandidate } from './scan'
import { devProjectDescriptor } from './descriptor'
import { openFolderIn, type OpenTarget } from './open-in'
import { ProjectHub } from './hub'
import { DepsCheck } from './deps-check'

const SCRIPT_NAME = /^[\w:.\-@/]+$/

type Row = typeof devProjects.$inferSelect

/** «Прибрати з Vault» removes the project for good with every trace (TrashService.purge). */
export interface DevProjectPurge {
  purge(ref: EntityRef): void
}

export class DevProjectsModule {
  readonly descriptor: EntityDescriptor
  private readonly hub: ProjectHub
  private readonly deps: DepsCheck

  constructor(
    private readonly m: ModuleContext,
    private readonly gitClient: GitClient,
    private readonly scripts: ScriptRunner,
    private readonly trash: DevProjectPurge,
    private readonly outside: Outside,
    npm: NpmProbe
  ) {
    this.descriptor = devProjectDescriptor((id) => this.scripts.killProject(id))
    this.hub = new ProjectHub(m)
    this.deps = new DepsCheck(() => this.db, npm)
  }

  private get db(): Orm {
    return this.m.db.orm
  }

  private row(id: string): Row {
    const r = this.db
      .select()
      .from(devProjects)
      .where(and(eq(devProjects.id, id), isNull(devProjects.deletedAt)))
      .get()
    if (!r) throw new NotFoundError('Проєкт', id)
    return r
  }

  private validFolder(path: string): void {
    if (!existsSync(path) || !statSync(path).isDirectory())
      throw new UserError(`Папку не знайдено: ${path}`)
  }

  async describe(r: Row): Promise<DevProject> {
    const { depsReport, ...own } = r
    const exists = existsSync(r.path)
    const pkg = exists ? readPackage(r.path) : null
    const g = exists ? await this.gitClient.info(r.path) : null
    return {
      ...own,
      editor: r.editor as Editor,
      exists,
      packageManager: exists ? detectPm(r.path) : null,
      scripts: pkg?.scripts ?? {},
      framework: pkg ? detectFramework(pkg.deps) : null,
      git: g,
      githubRepo: r.githubRepo || githubRepoOf(g?.remoteUrl ?? null),
      running: this.scripts.running(r.id),
      deps: depsReport ?? null
    }
  }

  private live(): Row[] {
    return this.db.select().from(devProjects).where(isNull(devProjects.deletedAt)).all()
  }

  paths(): string[] {
    return this.live()
      .map((r) => r.path)
      .filter((p) => existsSync(p))
  }

  /** owner/repo → local project id (for GitHub page). */
  repoIndex(): Map<string, string> {
    const out = new Map<string, string>()
    for (const r of this.live()) if (r.githubRepo) out.set(r.githubRepo.toLowerCase(), r.id)
    return out
  }

  /** After an update: projects from before they were registry entities get into the search index. */
  reindex(): void {
    this.m.db.tx(() => {
      for (const r of this.live()) this.m.repo.search.indexRow('devProject', r)
    })
  }

  private touch(id: string): void {
    this.db.update(devProjects).set({ lastOpenedAt: now() }).where(eq(devProjects.id, id)).run()
  }

  private start(projectId: string, script: string): RunningScript {
    const p = this.row(projectId)
    this.validFolder(p.path)
    const pkg = readPackage(p.path)
    if (!pkg || !(script in pkg.scripts))
      throw new UserError(`У package.json немає скрипту «${script}»`)
    // On Windows the script runs through a shell: only plain script names (package.json keys).
    if (!SCRIPT_NAME.test(script))
      throw new UserError(`Назва скрипта «${script}» містить недозволені символи`)
    const run = this.scripts.start({
      projectId,
      script,
      cwd: p.path,
      pm: detectPm(p.path) ?? 'npm'
    })
    this.touch(projectId)
    return run
  }

  /** The folder in an editor, a terminal or Explorer: the path is the project's own (database), checked to exist. */
  private openIn(projectId: string, target: OpenTarget): void {
    const p = this.row(projectId)
    this.validFolder(p.path)
    this.touch(projectId)
    openFolderIn(this.outside, p.path, target, (message) =>
      this.m.bus.emit('toast', { kind: 'error', message })
    )
  }

  /**
   * «Прибрати з Vault»: the folder stays on disk, the project goes with its recorded time, links, tags and pins — in
   * one transaction, so no hours are left without an owner (a running timer on it stops with them).
   */
  remove(id: string): void {
    this.trash.purge({ type: 'devProject', id })
  }

  /** The timer's view of local projects (liveness and names). */
  timerOwner(): TimerOwner {
    return devProjectTimerOwner(this.db)
  }

  /** Folders under `root` (and root itself) that look like projects and are not added yet. */
  scan(root: string): ScanCandidate[] {
    this.validFolder(root)
    const known = new Set(this.live().map((r) => r.path.toLowerCase()))
    return scanFolder(root, known)
  }

  api(): DevProjectsApi {
    return {
      list: async () => {
        const rows = this.db
          .select()
          .from(devProjects)
          .where(isNull(devProjects.deletedAt))
          .orderBy(
            desc(devProjects.favorite),
            desc(devProjects.lastOpenedAt),
            asc(devProjects.name)
          )
          .all()
        return Promise.all(rows.map((r) => this.describe(r)))
      },
      get: async (id) => {
        const r = this.db
          .select()
          .from(devProjects)
          .where(and(eq(devProjects.id, idArg.parse(id)), isNull(devProjects.deletedAt)))
          .get()
        return r ? this.describe(r) : null
      },
      create: async (input) => {
        const data = devProjectInputSchema.parse(input)
        this.validFolder(data.path)
        const g = await this.gitClient.info(data.path)
        const ts = now()
        const row = this.db
          .insert(devProjects)
          .values({
            ...data,
            githubRepo: data.githubRepo || githubRepoOf(g?.remoteUrl ?? null),
            id: newId(),
            lastOpenedAt: null,
            createdAt: ts,
            updatedAt: ts
          })
          .returning()
          .get()
        this.m.repo.search.indexRow('devProject', row)
        return this.describe(row)
      },
      update: async (args) => {
        const { id, patch } = updateArgs(devProjectPatchSchema).parse(args)
        if (patch.path) this.validFolder(patch.path)
        const row = this.db
          .update(devProjects)
          .set({ ...patch, updatedAt: now() })
          .where(and(eq(devProjects.id, id), isNull(devProjects.deletedAt)))
          .returning()
          .get()
        if (!row) throw new NotFoundError('Проєкт', id)
        this.m.repo.search.indexRow('devProject', row)
        return this.describe(row)
      },
      remove: async (id) => this.remove(idArg.parse(id)),
      pickFolder: async () => {
        const res = await dialog.showOpenDialog(
          BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0],
          {
            title: 'Оберіть папку',
            properties: ['openDirectory']
          }
        )
        return res.canceled ? null : (res.filePaths[0] ?? null)
      },
      scan: async (root) => this.scan(z.string().min(1).max(1000).parse(root)),
      open: async (args) => {
        const { projectId, target } = openInSchema.parse(args)
        this.openIn(projectId, target)
      },
      run: async (args) => {
        const { projectId, script } = runScriptSchema.parse(args)
        return this.start(projectId, script)
      },
      stop: async (runId) => this.scripts.stop(z.string().parse(runId)),
      runs: async () => this.scripts.list(),
      logs: async (runId) => this.scripts.logs(z.string().parse(runId)),
      clearLog: async (runId) => this.scripts.clearLog(z.string().parse(runId)),
      clearFinished: async () => this.scripts.clearFinished(),
      related: async (id) => this.hub.related(this.row(idArg.parse(id))),
      suggestLinks: async (id) => this.hub.suggest(this.row(idArg.parse(id))),
      linkMany: async (args) => {
        const { projectId, refs } = linkManySchema.parse(args)
        return this.hub.linkMany(this.row(projectId).id, refs)
      },
      checkDeps: async (id) => {
        const p = this.row(idArg.parse(id))
        this.validFolder(p.path)
        return this.deps.check(p)
      }
    }
  }
}
