import type { ActiveTimer } from '@shared/domain/time'
import { ACTIVE } from '@/components/common/record/time-section/time-section.fixtures'
import type {
  CaptureInfo,
  DevProject,
  GithubCommit,
  GithubIssue,
  GithubRepo,
  GithubStatus,
  RunningScript
} from '@shared/domain/dev'
import { DAY, T0 } from '@/lib/storybook/sample-data'

export const RUN: RunningScript = {
  runId: 'r1',
  projectId: 'd1',
  script: 'dev',
  pid: 4128,
  startedAt: T0 - 600_000,
  finishedAt: null,
  stopped: false,
  status: 'running',
  exitCode: null,
  url: 'http://localhost:5173'
}

export const RUN_FAILED: RunningScript = {
  ...RUN,
  runId: 'r2',
  script: 'build',
  finishedAt: T0 - 540_000,
  stopped: false,
  status: 'failed',
  exitCode: 1,
  url: null
}

export const PROJECT: DevProject = {
  id: 'd1',
  name: 'vault-landing',
  path: 'C:\\Projects\\vault-landing',
  notes: 'Лендінг продукту: Vite + React.',
  editor: 'vscode',
  mainScript: 'dev',
  favorite: true,
  githubRepo: 'acme/vault-landing',
  lastOpenedAt: T0 - 2 * DAY,
  createdAt: T0 - 90 * DAY,
  updatedAt: T0 - DAY,
  exists: true,
  packageManager: 'npm',
  scripts: { dev: 'vite', build: 'tsc && vite build', test: 'vitest' },
  framework: 'Vite',
  git: {
    branch: 'main',
    dirty: 3,
    ahead: 2,
    behind: 0,
    lastCommit: { hash: 'a1b2c3d', message: 'Додати секцію цін', author: 'Олена', at: T0 - DAY },
    remoteUrl: 'https://github.com/acme/vault-landing',
    unsafeConfig: []
  },
  running: [],
  deps: null
}

export const PROJECT_RUNNING: DevProject = { ...PROJECT, running: [RUN] }

export const PROJECT_MISSING: DevProject = {
  ...PROJECT,
  id: 'd2',
  name: 'old-prototype-with-a-very-long-project-name-for-overflow-checks',
  exists: false,
  packageManager: null,
  scripts: {},
  framework: null,
  git: null,
  favorite: false,
  githubRepo: '',
  notes: ''
}

export const STATUS_CONNECTED: GithubStatus = {
  connected: true,
  login: 'olena-k',
  name: 'Олена Коваль',
  avatarUrl: null,
  error: null,
  rateRemaining: 4980
}

export const REPO: GithubRepo = {
  fullName: 'acme/vault-landing',
  name: 'vault-landing',
  owner: 'acme',
  description: 'Лендінг продукту',
  private: false,
  fork: false,
  url: 'https://github.com/acme/vault-landing',
  defaultBranch: 'main',
  language: 'TypeScript',
  stars: 42,
  openIssues: 5,
  pushedAt: T0 - DAY,
  localProjectId: 'd1'
}

export const REPOS: GithubRepo[] = [
  REPO,
  {
    ...REPO,
    fullName: 'acme/internal-tools',
    name: 'internal-tools',
    private: true,
    stars: 0,
    localProjectId: null
  },
  {
    ...REPO,
    fullName: 'olena-k/dotfiles',
    name: 'dotfiles',
    owner: 'olena-k',
    description: null,
    language: null,
    openIssues: 0,
    localProjectId: null
  }
]

export const ISSUE: GithubIssue = {
  id: 1,
  number: 128,
  title: 'Кнопка «Купити» не реагує на Safari',
  url: 'https://github.com/acme/vault-landing/issues/128',
  repo: 'acme/vault-landing',
  state: 'open',
  isPullRequest: false,
  labels: [{ name: 'bug', color: 'd73a4a' }],
  author: 'olena-k',
  comments: 3,
  createdAt: T0 - 5 * DAY,
  updatedAt: T0 - DAY
}

export const ISSUES: GithubIssue[] = [
  ISSUE,
  {
    ...ISSUE,
    id: 2,
    number: 131,
    title: 'Оновити залежності',
    isPullRequest: true,
    labels: [],
    comments: 0
  }
]

export const COMMITS: GithubCommit[] = [
  {
    sha: 'a1b2c3d4',
    repo: 'acme/vault-landing',
    message: 'Додати секцію цін',
    author: 'Олена',
    url: 'https://github.com/acme/vault-landing/commit/a1b2c3d4',
    at: T0 - DAY
  },
  {
    sha: 'e5f6a7b8',
    repo: 'acme/vault-landing',
    message: 'Виправити відступи',
    author: 'Олена',
    url: 'https://github.com/acme/vault-landing/commit/e5f6a7b8',
    at: T0 - 2 * DAY
  }
]

export const CAPTURE_OFF: CaptureInfo = {
  enabled: false,
  port: 47219,
  token: '',
  extensionDir: 'C:\\Users\\Користувач\\AppData\\Roaming\\Vault\\extension',
  extensionVersion: '0.4.0',
  running: false,
  clients: []
}

export const CAPTURE_PAIRED: CaptureInfo = {
  ...CAPTURE_OFF,
  enabled: true,
  token: 'vk_9f3a1c5e7b2d4a6c8e0f',
  running: true,
  clients: [
    {
      origin: 'chrome-extension://abcdefghijklmnopabcdefghijklmnop',
      approvedAt: T0 - 3 * DAY,
      vault: true
    }
  ]
}

/** The app-wide timer running on PROJECT (its ■ shows the time, the title-bar pill names it). */
export const DEV_TIMER: ActiveTimer = {
  ...ACTIVE,
  entityType: 'devProject',
  entityId: PROJECT.id,
  title: PROJECT.name
}
