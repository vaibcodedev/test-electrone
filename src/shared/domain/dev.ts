/**
 * Developer workspace: local projects (open in editor, run package.json scripts with live logs),
 * GitHub (repos, open issues, recent commits) and the browser-capture bridge.
 */
import { z } from 'zod'
import { MAX } from './limits'
import { idSchema, patchOf, urlSchema } from './common'
import { BOOKMARK_KINDS } from './bookmarks'
import { SNIPPET_LANGUAGES } from './snippets'
import type { DepsReport } from './dev-deps'

/* ───────────── Local projects ───────────── */

export const EDITORS = ['vscode', 'cursor'] as const
export type Editor = (typeof EDITORS)[number]

export const devProjectInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX.name),
  /** Absolute folder path. */
  path: z.string().trim().min(1).max(1000),
  notes: z.string().max(MAX.note).default(''),
  /** Preferred editor for the big «Открыть» button. */
  editor: z.enum(EDITORS).default('vscode'),
  /** Script started by «Запустить» (defaults to dev/start). */
  mainScript: z.string().max(100).default(''),
  favorite: z.boolean().default(false),
  /** Link to a CRM contract / board etc. is done with entity links. */
  githubRepo: z.string().max(200).default('')
})
export const devProjectPatchSchema = patchOf(devProjectInputSchema)
export type DevProjectInput = z.input<typeof devProjectInputSchema>
export type DevProjectPatch = z.input<typeof devProjectPatchSchema>

export type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun'

export interface GitInfo {
  branch: string | null
  /** Changed/untracked files. */
  dirty: number
  ahead: number
  behind: number
  lastCommit: { hash: string; message: string; author: string; at: number } | null
  remoteUrl: string | null
  /**
   * Config keys of this repository that make git run commands (`filter.*.clean`, `core.pager`…). Not empty — git is
   * not run there: branch and last commit come from the files, changes and commit counts are unknown.
   */
  unsafeConfig: string[]
}

export interface DevProject {
  id: string
  name: string
  path: string
  notes: string
  editor: Editor
  mainScript: string
  favorite: boolean
  githubRepo: string
  lastOpenedAt: number | null
  createdAt: number
  updatedAt: number
  /** Live data (null when the folder is missing). */
  exists: boolean
  packageManager: PackageManager | null
  scripts: Record<string, string>
  framework: string | null
  git: GitInfo | null
  running: RunningScript[]
  /** The last «Перевірити залежності» (null — never checked). */
  deps: DepsReport | null
}

export interface RunningScript {
  runId: string
  projectId: string
  script: string
  pid: number | null
  startedAt: number
  /** When the process ended; null while it runs. */
  finishedAt: number | null
  /** It was stopped on request (the «Зупинити» button, removing the project, quitting), not ended by itself. */
  stopped: boolean
  status: 'running' | 'exited' | 'failed'
  exitCode: number | null
  /** First http://localhost… seen in the output. */
  url: string | null
}

/** How much of a run's log is kept: chunks in the main process, rows in the log view. */
export const LOG_MAX_ROWS = 3000

export interface LogChunk {
  runId: string
  /** 1, 2, 3… within the run: a chunk seen twice (the loaded log and a live batch) is told by it. */
  seq: number
  /** Output as the process wrote it: newlines, carriage returns and ANSI sequences stay (the log view reads them). */
  text: string
  stream: 'out' | 'err' | 'sys'
}

export const runScriptSchema = z.object({ projectId: idSchema, script: z.string().min(1).max(100) })
export const openInSchema = z.object({
  projectId: idSchema,
  target: z.enum(['vscode', 'cursor', 'terminal', 'folder'])
})

/* ───────────── GitHub ───────────── */

export interface GithubStatus {
  connected: boolean
  login: string | null
  name: string | null
  avatarUrl: string | null
  error: string | null
  rateRemaining: number | null
}

export interface GithubRepo {
  fullName: string
  name: string
  owner: string
  description: string | null
  private: boolean
  fork: boolean
  url: string
  defaultBranch: string
  language: string | null
  stars: number
  openIssues: number
  pushedAt: number | null
  /** Local project linked to this repo, if any. */
  localProjectId: string | null
}

export interface GithubIssue {
  id: number
  number: number
  title: string
  url: string
  repo: string
  state: 'open' | 'closed'
  isPullRequest: boolean
  labels: { name: string; color: string }[]
  author: string
  comments: number
  createdAt: number
  updatedAt: number
}

export interface GithubCommit {
  sha: string
  repo: string
  message: string
  author: string
  url: string
  at: number
}

export const githubTokenSchema = z.object({ token: z.string().trim().max(500) })

/* ───────────── Browser capture (Chrome extension bridge) ───────────── */

/** Only append: old popups send the first five, extension 0.2+ adds snippet / note / problem. */
export const CAPTURE_TARGETS = [
  'design',
  'bookmark',
  'library',
  'component',
  'application',
  'snippet',
  'note',
  'problem'
] as const
export type CaptureTarget = (typeof CAPTURE_TARGETS)[number]

/**
 * Names older popups send for today's targets: «Проблема» was `fix` before extension 0.4. Still accepted (saved as
 * `problem`) and listed in /ping, so an older popup does not ask to update Vault.
 */
const LEGACY_CAPTURE_TARGETS = ['fix'] as const

/** Every target name this Vault accepts: today's and the older ones (/ping lists them all). */
export const ACCEPTED_CAPTURE_TARGETS = [...CAPTURE_TARGETS, ...LEGACY_CAPTURE_TARGETS] as const

const currentTarget = (t: (typeof ACCEPTED_CAPTURE_TARGETS)[number]): CaptureTarget =>
  t === 'fix' ? 'problem' : t

export const captureSchema = z.object({
  target: z.enum(ACCEPTED_CAPTURE_TARGETS).transform(currentTarget),
  url: urlSchema,
  /** Popups before the 200-character titles sent up to 500: still accepted, the server clips to MAX.title. */
  title: z.string().max(500).default(''),
  /** Clipped to the target section's notes (MAX.note for most) by the server. */
  note: z.string().max(10_000).default(''),
  tags: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  /** data:image/png;base64,… */
  screenshot: z.string().max(25_000_000).nullable().default(null),
  /** Selected text on the page (job description, code…), editable in the popup. */
  selection: z.string().max(200_000).default(''),
  /** Vacancy: company name. */
  company: z.string().trim().max(200).default(''),
  /** Bookmark: type chosen in the popup (guessed from the site otherwise). */
  kind: z.enum(BOOKMARK_KINDS).optional(),
  /**
   * Bookmark: what the page says about itself (og:description, og:site_name, og:image), read by the popup. Lets
   * the tile be filled when Vault can't read the site; an older Vault drops these fields.
   */
  pageDescription: z.string().max(10_000).default(''),
  siteName: z.string().max(500).default(''),
  pageImage: z.string().trim().max(2048).default(''),
  /** Snippet: language guessed in the popup and maybe corrected there; a plain «text» snippet without it. */
  language: z.enum(SNIPPET_LANGUAGES).optional(),
  /** Problem: how it was solved (optional: an error without it is saved as unresolved). */
  solution: z.string().max(200_000).default('')
})
export type CaptureInput = z.input<typeof captureSchema>

/** An extension the person let in with «Дозволити» (it got the key by pairing). */
export interface CaptureClient {
  /** chrome-extension://<id> or moz-extension://<uuid>. */
  origin: string
  approvedAt: number
  /** The id matches the extension Vault ships (its manifest `key`): «Розширення Vault», not an unknown one. */
  vault: boolean
}

export interface CaptureInfo {
  enabled: boolean
  port: number
  token: string
  /** The folder Chrome loads: `<userData>/extension`, refreshed from the bundled copy on start. */
  extensionDir: string
  /** Version of the extension in that folder (what /ping reports); null when there is none. */
  extensionVersion: string | null
  running: boolean
  /** Extensions paired by a click in Vault; a new key («Відключити») clears the list. */
  clients: CaptureClient[]
}

/** A pairing request waiting for «Дозволити» / «Відхилити» in Vault. */
export interface PairRequestView {
  id: string
  origin: string
  /** The requester is the extension Vault ships (stable id from its manifest `key`). */
  vault: boolean
  expiresAt: number
}

export const pairAnswerSchema = z.object({
  id: z.string().min(1).max(64),
  allow: z.boolean()
})
export type PairAnswer = z.infer<typeof pairAnswerSchema>

/** «Встановити розширення»: the folder (its path is on the clipboard) and whether Chrome was opened. */
export interface ExtensionInstallResult {
  dir: string
  browserOpened: boolean
}
