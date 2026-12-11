import {
  CREDENTIAL_KIND_LABEL,
  DB_ENGINE_LABEL,
  MAIL_SECURITY_LABEL,
  credentialMainLine,
  credentialSearchText,
  type Credential,
  type CredentialKind
} from '@shared/domain/credentials'
import { hostOf } from '@/lib/format/format'

/** «Сервер · Hetzner», «База даних · PostgreSQL · SSL»: the kind and what tells two of a kind apart. */
export function credentialKindLine(item: Credential): string {
  const f = item.fields
  const details: (string | undefined)[] = []
  if (item.kind === 'server') details.push(f.provider)
  if (item.kind === 'database')
    details.push(DB_ENGINE_LABEL[f.engine ?? 'postgresql'], f.ssl ? 'SSL' : undefined)
  if (item.kind === 'ftp') details.push((f.protocol ?? 'sftp').toUpperCase())
  if (item.kind === 'mail') details.push(MAIL_SECURITY_LABEL[f.security ?? 'ssl'])
  // An account's main line is its login: the site it belongs to goes here.
  if (item.kind === 'account' && item.login && item.url) details.push(hostOf(item.url))
  return [CREDENTIAL_KIND_LABEL[item.kind], ...details.filter(Boolean)].join(' · ')
}

/** The main line's own copy: what it copies is named («Скопіювати адресу»), never a bare «Скопіювати». */
export interface LineCopy {
  value: string
  /** The button's name and tooltip. */
  label: string
  /** The toast. */
  done: string
}

/**
 * What the copy beside the main line copies, by kind. None where the line is not a value to paste (an API key's
 * service name) or the kind's primary action already copies it (a database's connection string).
 */
export function lineCopy(item: Credential): LineCopy | null {
  const line = credentialMainLine(item)
  if (!line) return null
  const f = item.fields
  switch (item.kind) {
    case 'account':
      return item.login
        ? { value: item.login, label: 'Скопіювати логін', done: 'Логін скопійовано' }
        : { value: line, label: 'Скопіювати адресу сайту', done: 'Адресу скопійовано' }
    case 'server':
    case 'ftp':
      return f.host ? { value: line, label: 'Скопіювати адресу', done: 'Адресу скопійовано' } : null
    case 'hosting':
      return { value: line, label: 'Скопіювати домен', done: 'Домен скопійовано' }
    case 'mail':
      return item.login
        ? { value: item.login, label: 'Скопіювати email', done: 'Email скопійовано' }
        : null
    case 'other': {
      const first = f.pairs?.find((p) => !p.secret && p.value)
      return first
        ? {
            value: first.value,
            label: `Скопіювати: ${first.name.toLowerCase()}`,
            done: `${first.name} — скопійовано`
          }
        : null
    }
    case 'database':
    case 'apiKey':
      return null
  }
}

/** The one prominent action of a card, by kind; the rest live in «⋯» and in the fields. */
export type PrimaryKind = 'terminal' | 'connection' | 'open' | 'copyKey' | 'copyPassword'

export function primaryOf(item: Credential): PrimaryKind | null {
  if (item.kind === 'server' && item.fields.host) return 'terminal'
  if (item.kind === 'database' && item.fields.host) return 'connection'
  if (item.kind === 'apiKey' && item.hasSecret) return 'copyKey'
  if ((item.kind === 'account' || item.kind === 'hosting') && item.url.trim()) return 'open'
  if (item.hasSecret && item.kind !== 'apiKey') return 'copyPassword'
  return null
}

/** Where the access's link leads, by kind: the card's and the menu's «Відкрити …». */
export const URL_ACTION: Record<CredentialKind, string> = {
  account: 'Відкрити сайт',
  server: 'Відкрити панель провайдера',
  database: 'Відкрити сайт',
  ftp: 'Відкрити сайт',
  apiKey: 'Відкрити консоль',
  hosting: 'Відкрити панель',
  mail: 'Відкрити сайт',
  other: 'Відкрити сайт'
}

/** Search inside the section: name, kind, main line, login, host, service, notes — never a secret. */
export function matchesCredential(item: Credential, query: string): boolean {
  const q = query.trim().toLocaleLowerCase('uk')
  if (!q) return true
  const text = [
    credentialSearchText(item),
    credentialKindLine(item),
    credentialMainLine(item),
    item.login,
    item.notes
  ]
    .join(' ')
    .toLocaleLowerCase('uk')
  return q.split(/\s+/).every((word) => text.includes(word))
}

/** The section shows its search from this many accesses (fewer are read at a glance). */
export const SEARCH_FROM = 5

/** Cards a list shows before «Показати ще». */
export const CARDS_FIRST = 6

export const CREDENTIAL_FORMS: [string, string, string] = ['доступ', 'доступи', 'доступів']
