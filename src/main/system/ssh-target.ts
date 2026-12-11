/** An SSH target: checks of every part and the ssh arguments. */

import { homedir } from 'os'
import { isIP } from 'net'
import { SSH_DEFAULT_PORT } from '@shared/domain/credentials'
import { UserError } from '../core/util'

/** What main reads from the record: the stored values as they are (an import may have put anything there). */
export interface SshTargetInput {
  host: unknown
  port: unknown
  login: unknown
  keyPath: unknown
}

/** The checked target: every part safe to hand to ssh as one argument. */
export interface SshTarget {
  host: string
  port: number
  login: string
  keyPath: string
}

/* ───────────── Validation (allow-lists) ───────────── */

/** DNS labels (letters, digits, `-`, `_`), dot-separated, never starting or ending with `-`; ≤ 253 characters. */
const LABEL = '[A-Za-z0-9_](?:[A-Za-z0-9_-]{0,61}[A-Za-z0-9_])?'

const HOSTNAME = new RegExp(`^(?=.{1,253}$)${LABEL}(?:\\.${LABEL})*\\.?$`)

/** A login: Latin letters, digits and `. _ - @`, never starting with `-` (ssh would read it as an option). */
const LOGIN = /^[A-Za-z0-9_][A-Za-z0-9._@-]{0,127}$/

/** One folder or file name of a Windows path: letters of any script, digits, space and `_ . - ( ) ~ + @ #`. */
const PATH_PART = '[\\p{L}\\p{M}\\p{N} _.()~+@#-]+'

/** An absolute path on a drive (`C:\…`): no quotes, `$`, `%`, `;`, `&`, `|`, `<`, `>`, `^`, `!`, backticks. */
const SAFE_PATH = new RegExp(`^[A-Za-z]:\\\\(?:${PATH_PART}\\\\)*${PATH_PART}$`, 'u')

export const SSH_ERRORS = {
  host: 'Поле «Хост» не підходить для SSH: лише домен або IP-адреса — латинські літери, цифри, крапка й дефіс, без пробілів, порту та https://.',
  login:
    'Поле «Користувач» не підходить для SSH: лише латинські літери, цифри та . _ - @, без пробілів і не з дефіса на початку.',
  port: 'Поле «Порт» має бути цілим числом від 1 до 65535.',
  keyPath:
    'Поле «Файл ключа»: вкажіть шлях до файлу на цьому комп’ютері: повний (C:\\Users\\…\\.ssh\\id_ed25519) або від домашньої папки (~/.ssh/id_ed25519) — без лапок і символів $ % ; & | < > ^ !',
  keyMissing: 'Файл ключа не знайдено на цьому комп’ютері — перевірте поле «Файл ключа».'
} as const

/** Whether `p` is an absolute drive path without characters any shell or wt.exe could treat specially. */
export function isSafeWindowsPath(p: string): boolean {
  return p.length <= 500 && SAFE_PATH.test(p)
}

function checkHost(raw: unknown): string {
  if (typeof raw !== 'string') throw new UserError(SSH_ERRORS.host)
  const v = raw.trim()
  if (!v) throw new UserError('Вкажіть хост сервера — поле «Хост».')
  // IPv6 may be typed in brackets; ssh takes it bare. No zone (`%eth0`): `%` is never let through.
  const bare = v.startsWith('[') && v.endsWith(']') ? v.slice(1, -1) : v
  if (/^[0-9A-Fa-f:.]+$/.test(bare) && bare.includes(':') && isIP(bare) === 6) return bare
  if (HOSTNAME.test(v)) return v
  throw new UserError(SSH_ERRORS.host)
}

function checkLogin(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  if (typeof raw !== 'string') throw new UserError(SSH_ERRORS.login)
  const v = raw.trim()
  if (v && !LOGIN.test(v)) throw new UserError(SSH_ERRORS.login)
  return v
}

function checkPort(raw: unknown): number {
  if (raw === null || raw === undefined) return SSH_DEFAULT_PORT
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1 || raw > 65_535)
    throw new UserError(SSH_ERRORS.port)
  return raw
}

async function checkKeyPath(
  raw: unknown,
  isFile: (p: string) => Promise<boolean>,
  home: string
): Promise<string> {
  if (raw === null || raw === undefined) return ''
  if (typeof raw !== 'string') throw new UserError(SSH_ERRORS.keyPath)
  // `C:/Users/…` is the same path; Windows takes either separator.
  const typed = raw.trim().replace(/\//g, '\\')
  if (!typed) return ''
  // `~\.ssh\id_ed25519` — the home folder, as in the terminal.
  const v = typed === '~' || typed.startsWith('~\\') ? home + typed.slice(1) : typed
  if (!isSafeWindowsPath(v)) throw new UserError(SSH_ERRORS.keyPath)
  if (!(await isFile(v))) throw new UserError(SSH_ERRORS.keyMissing)
  return v
}

/** Checks every part of the target; a UserError names the field to fix. */
export async function checkSshTarget(
  t: SshTargetInput,
  isFile: (p: string) => Promise<boolean>,
  home: string = homedir()
): Promise<SshTarget> {
  const host = checkHost(t.host)
  const port = checkPort(t.port)
  const login = checkLogin(t.login)
  return { host, port, login, keyPath: await checkKeyPath(t.keyPath, isFile, home) }
}

/**
 * ssh's arguments, one value per element: `-p 22 [-l user] [-i key] -- host`. The login goes through `-l` (never
 * `user@host`), and `--` ends the options, so a host can never be read as one (`-oProxyCommand=…`).
 */
export function sshArgs(t: SshTarget): string[] {
  return [
    '-p',
    String(t.port),
    ...(t.login ? ['-l', t.login] : []),
    ...(t.keyPath ? ['-i', t.keyPath] : []),
    '--',
    t.host
  ]
}
