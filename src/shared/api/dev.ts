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
}

export interface GithubApi {
  status(): Promise<GithubStatus>
  /** Empty string disconnects. Stored encrypted. */
  setToken(args: { token: string }): Promise<GithubStatus>
  repos(args?: { force?: boolean }): Promise<GithubRepo[]>
  issues(args?: { repo?: string; force?: boolean }): Promise<GithubIssue[]>
  commits(args?: { repo?: string; force?: boolean }): Promise<GithubCommit[]>
}
