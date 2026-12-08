import { existsSync, readFileSync, statSync } from 'fs'
import { isAbsolute, join, resolve } from 'path'
import { inflateSync } from 'zlib'

/**
 * Reading a repository without running git. A scanned folder may come from an untrusted archive: its `.git/config`
 * can name commands git runs by itself (a `filter.*.clean` driver runs during `git status`, `core.fsmonitor`,
 * `core.pager`, `diff.external`…). Such a repository gets no git process at all — the branch and the last commit are
 * read from the files.
 */

/**
 * Config keys (lower-cased; subsection replaced by `*`) whose value git may execute, or that pull in other files.
 * `core.hooksPath` is not here: husky sets it in every repository, and hooks never run on status/log.
 */
const UNSAFE_KEYS = [
  /^filter\.\*\.(clean|smudge|process)$/,
  /^core\.(fsmonitor|pager|sshcommand|gitproxy)$/,
  /^pager\./,
  /^diff\.external$/,
  /^diff\.\*\.(textconv|command)$/,
  /^gpg\.(program|\*\.program)$/,
  /^(include\.path|includeif\.\*\.path)$/
]
/** `core.fsmonitor = true` is git's own daemon, not a command. */
const BOOLEAN = /^(true|false|yes|no|on|off|1|0|)$/i
/** `git lfs install --local` writes exactly these: the user's own git-lfs, not a command from the folder. */
const LFS_FILTER = /^git-lfs (clean -- %f|smudge -- %f|filter-process)$/

export interface RepoFiles {
  /** The per-worktree git dir (HEAD lives here). */
  gitDir: string
  /** The shared git dir (config, refs, objects); equals gitDir outside linked worktrees. */
  commonDir: string
}

/** The git dirs of a folder: `.git` folder, or a `.git` file with `gitdir:` (linked worktree, submodule). */
export function repoFilesOf(path: string): RepoFiles | null {
  const dotGit = join(path, '.git')
  if (!existsSync(dotGit)) return null
  let gitDir = dotGit
  if (statSync(dotGit).isFile()) {
    const m = readFileSync(dotGit, 'utf8').match(/^gitdir:\s*(.+)$/m)
    if (!m) return null
    const target = m[1].trim()
    gitDir = isAbsolute(target) ? target : resolve(path, target)
  }
  let commonDir = gitDir
  const common = join(gitDir, 'commondir')
  if (existsSync(common)) {
    const target = readFileSync(common, 'utf8').trim()
    commonDir = isAbsolute(target) ? target : resolve(gitDir, target)
  }
  return { gitDir, commonDir }
}

/** Parsed `section.subsection.key` names with values. Keys and sections are case-insensitive in git. */
export function parseGitConfig(text: string): { key: string; sub: boolean; value: string }[] {
  const out: { key: string; sub: boolean; value: string }[] = []
  let section = ''
  let sub = false
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim()
    if (!line || line.startsWith('#') || line.startsWith(';')) continue
    const head = line.match(/^\[\s*([^\]\s"]+)(?:\s+"((?:[^"\\]|\\.)*)")?\s*\](.*)$/)
    if (head) {
      const name = head[1].toLowerCase()
      // `[section.sub]` (old syntax) also has a subsection.
      const dot = name.indexOf('.')
      section = dot >= 0 ? name.slice(0, dot) : name
      sub = head[2] !== undefined || dot >= 0
      line = head[3].trim()
      if (!line || line.startsWith('#') || line.startsWith(';')) continue
    }
    const kv = line.match(/^([A-Za-z][\w-]*)\s*(?:=\s*(.*))?$/)
    if (!kv || !section) continue
    out.push({
      key: `${section}.${kv[1].toLowerCase()}`,
      sub,
      value: (kv[2] ?? '').replace(/^"(.*)"$/, '$1')
    })
  }
  return out
}

/** The repository's own config files (shared and per-worktree). */
function configTexts(repo: RepoFiles): string[] {
  return [join(repo.commonDir, 'config'), join(repo.gitDir, 'config.worktree')]
    .filter((f) => existsSync(f))
    .map((f) => readFileSync(f, 'utf8'))
}

/** Config keys of this repository that let it run commands (empty — safe to run read-only git). */
export function unsafeGitKeys(repo: RepoFiles): string[] {
  const found = new Set<string>()
  for (const text of configTexts(repo))
    for (const { key, sub, value } of parseGitConfig(text)) {
      const [section, name] = [key.slice(0, key.indexOf('.')), key.slice(key.indexOf('.') + 1)]
      const shape = sub ? `${section}.*.${name}` : key
      if (shape === 'core.fsmonitor' && BOOLEAN.test(value.trim())) continue
      if (shape.startsWith('filter.*.') && LFS_FILTER.test(value.trim())) continue
      if (UNSAFE_KEYS.some((re) => re.test(shape))) found.add(shape)
    }
  return [...found]
}

/** `remote.origin.url` straight from the config text. */
export function originUrl(repo: RepoFiles): string | null {
  for (const text of configTexts(repo)) {
    let inOrigin = false
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim()
      const head = line.match(/^\[\s*remote\s+"([^"]*)"\s*\]/i)
      if (line.startsWith('[')) inOrigin = !!head && head[1] === 'origin'
      else if (inOrigin) {
        const m = line.match(/^url\s*=\s*(.+)$/i)
        if (m) return m[1].trim().replace(/^"(.*)"$/, '$1')
      }
    }
  }
  return null
}

/** Branch name from HEAD (null when detached) and the commit it points to. */
export function readHead(repo: RepoFiles): { branch: string | null; hash: string | null } {
  const head = join(repo.gitDir, 'HEAD')
  if (!existsSync(head)) return { branch: null, hash: null }
  const text = readFileSync(head, 'utf8').trim()
  const ref = text.match(/^ref:\s*(\S+)$/)
  if (!ref) return { branch: null, hash: /^[0-9a-f]{40,64}$/.test(text) ? text : null }
  const name = ref[1]
  const branch = name.startsWith('refs/heads/') ? name.slice(11) : name
  return { branch, hash: resolveRef(repo, name) }
}

function resolveRef(repo: RepoFiles, name: string): string | null {
  if (name.includes('..')) return null
  const loose = join(repo.commonDir, name)
  if (existsSync(loose)) {
    const v = readFileSync(loose, 'utf8').trim()
    return /^[0-9a-f]{40,64}$/.test(v) ? v : null
  }
  const packed = join(repo.commonDir, 'packed-refs')
  if (!existsSync(packed)) return null
  for (const line of readFileSync(packed, 'utf8').split(/\r?\n/)) {
    const [hash, ref] = line.split(' ')
    if (ref === name && /^[0-9a-f]{40,64}$/.test(hash)) return hash
  }
  return null
}

/** A commit from a loose object (packed ones would need the pack format — then only the hash is known). */
export function readLooseCommit(
  repo: RepoFiles,
  hash: string
): { message: string; author: string; at: number } | null {
  const file = join(repo.commonDir, 'objects', hash.slice(0, 2), hash.slice(2))
  if (!existsSync(file)) return null
  try {
    const raw = inflateSync(readFileSync(file)).toString('utf8')
    const body = raw.slice(raw.indexOf('\0') + 1)
    if (!raw.startsWith('commit ')) return null
    const split = body.indexOf('\n\n')
    const headers = split >= 0 ? body.slice(0, split) : body
    const message = split >= 0 ? (body.slice(split + 2).split('\n')[0] ?? '') : ''
    const a = headers.match(/^author (.*) <[^>]*> (\d+) [+-]\d{4}$/m)
    return { message, author: a?.[1] ?? '', at: a ? Number(a[2]) * 1000 : 0 }
  } catch {
    return null
  }
}
