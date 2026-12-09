/** Local projects and GitHub. */

import type {
  DevProject,
  DevProjectInput,
  DevProjectPatch,
  GithubCommit,
  GithubIssue,
  GithubRepo,
  GithubStatus,
  LogChunk,
  RunningScript
} from '../domain/dev'
import type { DepsReport } from '../domain/dev-deps'
import type { LinkManyInput, LinkSuggestion, ProjectRelated } from '../domain/dev-hub'

export interface DevProjectsApi {
  list(): Promise<DevProject[]>
  get(id: string): Promise<DevProject | null>
  create(input: DevProjectInput): Promise<DevProject>
  update(args: { id: string; patch: DevProjectPatch }): Promise<DevProject>
  remove(id: string): Promise<void>
  /** Native folder picker; null if cancelled. */
  pickFolder(): Promise<string | null>
  /** Sub-folders of `root` that look like projects and are not added yet. */
  scan(
    root: string
  ): Promise<{ name: string; path: string; hasGit: boolean; hasPackage: boolean }[]>
  open(args: {
    projectId: string
    target: 'vscode' | 'cursor' | 'terminal' | 'folder'
  }): Promise<void>
  /** Runs a package.json script (only scripts that exist there). Logs stream via the "dev:log" event. */
  run(args: { projectId: string; script: string }): Promise<RunningScript>
  stop(runId: string): Promise<void>
  runs(): Promise<RunningScript[]>
  logs(runId: string): Promise<LogChunk[]>
  /** Forgets the output kept so far (the «Очистити» of the log view); the process goes on. */
  clearLog(runId: string): Promise<void>
  clearFinished(): Promise<void>
  /** Records tied to the project: its «Зв’язки» and the records with its tag. */
  related(id: string): Promise<ProjectRelated>
  /** Records that mention the project's name and are not tied to it yet (found through the search index). */
  suggestLinks(id: string): Promise<LinkSuggestion[]>
  /** «Зв’язати всі»: links the records to the project; how many links were added. */
  linkMany(args: LinkManyInput): Promise<number>
  /** «Перевірити залежності»: runs `npm outdated --json` and `npm audit --json` (read-only), stores the result. */
  checkDeps(id: string): Promise<DepsReport>
}

export interface GithubApi {
  status(): Promise<GithubStatus>
  /** Empty string disconnects. Stored encrypted. */
  setToken(args: { token: string }): Promise<GithubStatus>
  repos(args?: { force?: boolean }): Promise<GithubRepo[]>
  issues(args?: { repo?: string; force?: boolean }): Promise<GithubIssue[]>
  commits(args?: { repo?: string; force?: boolean }): Promise<GithubCommit[]>
}
