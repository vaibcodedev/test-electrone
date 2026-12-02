/** Derived lines (card, quick actions). */

import { hostOf } from '../../url'
import { DB_DEFAULT_PORT, FTP_DEFAULT_PORT, SSH_DEFAULT_PORT } from './kinds'
import type { Credential, CredentialFields } from './model'

/* ───────────── Derived lines (card, quick actions) ───────────── */

const urlHost = (url: string): string => hostOf(url) ?? ''

/** IPv6 goes in brackets inside a URL or `user@host`. */
const hostPart = (host: string): string =>
  host.includes(':') && !host.startsWith('[') ? `[${host}]` : host

type Line = Pick<Credential, 'kind' | 'url' | 'login' | 'fields'>

export function serverPort(f: CredentialFields): number {
  return f.port ?? SSH_DEFAULT_PORT
}

/** `ssh -p 22 user@host`, with `-i "<path>"` when a key file is set. */
export function sshCommand(c: Pick<Credential, 'login' | 'fields'>): string {
  const f = c.fields
  const target = `${c.login ? `${c.login}@` : ''}${hostPart(f.host ?? '')}`
  const key = f.keyPath ? ` -i ${/\s/.test(f.keyPath) ? `"${f.keyPath}"` : f.keyPath}` : ''
  return `ssh -p ${serverPort(f)}${key} ${target}`
}

/**
 * The database URL: `postgres://user@host:5432/db`; with `password` (only main passes it, for «з паролем») — after
 * the user. SQL Server takes the JDBC-like `sqlserver://host:port;database=…` that its drivers read.
 */
export function connectionString(
  c: Pick<Credential, 'login' | 'fields'>,
  password?: string
): string {
  const f = c.fields
  const engine = f.engine ?? 'postgresql'
  const port = f.port ?? DB_DEFAULT_PORT[engine]
  const host = hostPart(f.host ?? '')
  const db = f.database ?? ''
  if (engine === 'mssql') {
    const parts = [`sqlserver://${host}:${port}`]
    if (db) parts.push(`database=${db}`)
    if (c.login) parts.push(`user=${c.login}`)
    if (password) parts.push(`password={${password.replace(/}/g, '}}')}}`)
    if (f.ssl) parts.push('encrypt=true')
    return parts.join(';')
  }
  const auth = c.login
    ? `${encodeURIComponent(c.login)}${password ? `:${encodeURIComponent(password)}` : ''}@`
    : password
      ? `:${encodeURIComponent(password)}@`
      : ''
  const scheme =
    engine === 'postgresql'
      ? 'postgres'
      : engine === 'mongodb'
        ? 'mongodb'
        : engine === 'redis'
          ? f.ssl
            ? 'rediss'
            : 'redis'
          : 'mysql'
  const ssl =
    !f.ssl || engine === 'redis'
      ? ''
      : engine === 'postgresql'
        ? '?sslmode=require'
        : engine === 'mongodb'
          ? '?tls=true'
          : '?ssl-mode=REQUIRED'
  return `${scheme}://${auth}${host}:${port}${db ? `/${encodeURIComponent(db)}` : ''}${ssl}`
}

/** `sftp://user@host:22/path` */
export function ftpAddress(c: Pick<Credential, 'login' | 'fields'>): string {
  const f = c.fields
  const protocol = f.protocol ?? 'sftp'
  const port = f.port ?? FTP_DEFAULT_PORT[protocol]
  const path = f.path ? (f.path.startsWith('/') ? f.path : `/${f.path}`) : ''
  return `${protocol}://${c.login ? `${c.login}@` : ''}${hostPart(f.host ?? '')}:${port}${path}`
}

/** The card's main line: who and where, at a glance (`user@1.2.3.4:22`, `admin@site.com`, `postgres://…/db`). */
export function credentialMainLine(c: Line): string {
  const f = c.fields
  switch (c.kind) {
    case 'account':
      return c.login || urlHost(c.url)
    case 'server':
      return `${c.login ? `${c.login}@` : ''}${hostPart(f.host ?? '')}:${serverPort(f)}`
    case 'database':
      return connectionString(c)
    case 'ftp':
      return ftpAddress(c)
    case 'apiKey':
      return f.service || urlHost(c.url)
    case 'hosting':
      return f.domain || urlHost(c.url)
    case 'mail':
      return [c.login, f.host].filter(Boolean).join(' · ')
    case 'other': {
      const first = f.pairs?.find((p) => !p.secret && p.value)
      return first ? `${first.name}: ${first.value}` : ''
    }
  }
}

/** Words Ctrl+K finds the access by (via its client or project): name, host, service, domain — never a secret. */
export function credentialSearchText(c: Line & Pick<Credential, 'label'>): string {
  const f = c.fields
  return [c.label, f.host, f.service, f.domain, f.provider, urlHost(c.url)]
    .filter(Boolean)
    .join(' ')
}
