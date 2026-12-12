import { asc, eq, inArray, or } from 'drizzle-orm'
import type { EntityType } from '@shared/entity-types'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import {
  credentialSearchText,
  isColumnKey,
  kindFieldKeys,
  kindHas,
  kindSecretKeys,
  type Credential,
  type CredentialFields,
  type CredentialKind,
  type CredentialPayment,
  type CredentialSecretField
} from '@shared/domain/credentials'
import { nextBillingAt, type SubscriptionPeriod } from '@shared/domain/finance'
import { clients, credentials, projects, subscriptions } from '../../../db/schema'
import type { Orm } from '../../../db/client'
import { addDays, NotFoundError } from '../../../core/util'
import type { SecretClipboard } from '../../../services/secret-clipboard'
import type { SshLauncher } from '../../../system/ssh-terminal'
import type { ModuleContext } from '../../context'
import type { CredentialRow } from '../shared'
import type { CredentialCopyField } from '.'
import {
  TERM_REMINDERS,
  isKind,
  readJson,
  readPairs,
  type StoredFields,
  type StoredSecrets
} from './stored'

/** Credential rows: fields, encrypted secrets, payments, search text, the calendar. */
export abstract class CredentialsStore {
  constructor(
    protected readonly m: ModuleContext,
    protected readonly clipboard?: SecretClipboard,
    protected readonly terminal?: SshLauncher
  ) {}

  protected get db(): Orm {
    return this.m.db.orm
  }

  private payments(ids: string[]): Map<string, CredentialPayment> {
    const out = new Map<string, CredentialPayment>()
    if (!ids.length) return out
    for (const s of this.db
      .select()
      .from(subscriptions)
      .where(inArray(subscriptions.id, ids))
      .all()) {
      out.set(s.id, {
        id: s.id,
        title: s.title,
        amount: s.amount,
        currency: s.currency,
        period: s.period as SubscriptionPeriod,
        ownExpense: s.ownExpense,
        active: s.active,
        nextAt: nextBillingAt({ ...s, period: s.period as SubscriptionPeriod })
      })
    }
    return out
  }

  protected toCredential(r: CredentialRow, payments?: Map<string, CredentialPayment>): Credential {
    const kind = isKind(r.kind) ? r.kind : 'account'
    const raw = readJson(r.fields)
    const fields: CredentialFields = {}
    for (const key of kindFieldKeys(kind)) {
      if (key === 'pairs') fields.pairs = readPairs(raw.pairs)
      else if (key in raw) (fields as Record<string, unknown>)[key] = raw[key]
    }
    const own = kindSecretKeys(kind)
    const pay = payments ?? this.payments(r.subscriptionId ? [r.subscriptionId] : [])
    return {
      id: r.id,
      projectId: r.projectId,
      clientId: r.clientId,
      kind,
      label: r.label,
      url: r.url,
      login: r.login,
      hasSecret: !!r.secret,
      notes: r.notes,
      fields,
      secretsSet: (raw.$secrets ?? []).filter((k): k is CredentialSecretField =>
        (own as string[]).includes(k)
      ),
      subscriptionId: r.subscriptionId,
      payment: (r.subscriptionId && pay.get(r.subscriptionId)) || null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    }
  }

  private rowsOf(where: { projectIds?: string[]; clientId?: string }): CredentialRow[] {
    const conds = [
      where.projectIds?.length ? inArray(credentials.projectId, where.projectIds) : undefined,
      where.clientId ? eq(credentials.clientId, where.clientId) : undefined
    ].filter(Boolean)
    if (!conds.length) return []
    return this.db
      .select()
      .from(credentials)
      .where(or(...conds))
      .orderBy(asc(credentials.label))
      .all()
  }

  forOwner(where: { projectIds?: string[]; clientId?: string }): Credential[] {
    const rows = this.rowsOf(where)
    const pay = this.payments([...new Set(rows.flatMap((r) => r.subscriptionId ?? []))])
    return rows.map((r) => this.toCredential(r, pay))
  }

  /**
   * What the global search knows of a client's or project's accesses (their record's searchDoc): names, hosts,
   * services, domains — never a secret. The AI reads the same text, so it never sees one either.
   */
  searchText(where: { projectId?: string; clientId?: string }): string {
    const rows = this.rowsOf({
      projectIds: where.projectId ? [where.projectId] : undefined,
      clientId: where.clientId
    })
    return rows.map((r) => credentialSearchText(this.toCredential(r, new Map()))).join('\n')
  }

  /**
   * Ids of the accesses each client (`clientId`) or project (`projectId`) owns — what the FK cascade deletes with it
   * when it leaves the trash for good (descriptor `credentialsOnPurge`). Ids only, never a secret.
   */
  idsByOwner(owner: 'clientId' | 'projectId', ids: string[]): Map<string, string[]> {
    const out = new Map<string, string[]>()
    if (!ids.length) return out
    const column = credentials[owner]
    const rows = this.db
      .select({ id: credentials.id, owner: column })
      .from(credentials)
      .where(inArray(column, ids))
      .all()
    for (const r of rows) if (r.owner) out.set(r.owner, [...(out.get(r.owner) ?? []), r.id])
    return out
  }

  /** The owner's search entry follows its accesses (the descriptor's searchDoc reads searchText). */
  protected reindexOwner(r: Pick<CredentialRow, 'projectId' | 'clientId'>): void {
    const refs: { type: EntityType; id: string }[] = []
    if (r.projectId) refs.push({ type: 'project', id: r.projectId })
    if (r.clientId) refs.push({ type: 'client', id: r.clientId })
    for (const ref of refs) {
      const row = this.m.registry.findRow(ref)
      if (row) this.m.repo.search.indexRow(ref.type, row)
    }
  }

  reindexAllOwners(): void {
    const owners = this.db
      .selectDistinct({ projectId: credentials.projectId, clientId: credentials.clientId })
      .from(credentials)
      .all()
    this.m.db.tx(() => owners.forEach((o) => this.reindexOwner(o)))
  }

  protected secretsOf(r: CredentialRow): StoredSecrets {
    if (!r.secrets) return {}
    const v = readJson(this.m.secrets.decrypt(r.secrets))
    return v as StoredSecrets
  }

  /**
   * Splits a parsed input / patch of `kind` into columns, `fields` and `secrets`, on top of what is stored (`row`).
   * Extra secrets: undefined — unchanged, '' — removed. A secret «Інше» pair with an empty value keeps the stored
   * one of that name. A changed kind keeps only what the new kind has: the old kind's fields and secrets (a 2FA key,
   * an SSH key, the password of a kind without one) are dropped, never left hidden in the record.
   */
  protected write(
    kind: CredentialKind,
    data: Record<string, unknown>,
    row?: CredentialRow
  ): Partial<typeof credentials.$inferInsert> {
    const values: Record<string, unknown> = { kind }
    const kindChanged = !!row && row.kind !== kind
    const fields: StoredFields = row ? readJson(row.fields) : {}
    const secretKeys = kindSecretKeys(kind)
    const pairsChange = kind === 'other' && Array.isArray(data.pairs)
    const touchesSecrets =
      kindChanged || pairsChange || secretKeys.some((k) => data[k] !== undefined)
    const stored: StoredSecrets = row && touchesSecrets ? this.secretsOf(row) : {}
    if (kindChanged) {
      const keep = new Set<string>(kindFieldKeys(kind))
      for (const key of Object.keys(fields)) if (!keep.has(key)) delete fields[key]
      for (const key of Object.keys(stored) as (keyof StoredSecrets)[])
        if (key === 'pairs' ? kind !== 'other' : !(secretKeys as string[]).includes(key))
          delete stored[key]
      if (!kindHas(kind, 'secret')) values.secret = ''
    }
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined || key === 'kind' || key === 'pairs') continue
      if (key === 'secret') values.secret = this.m.secrets.encrypt(String(value))
      else if (isColumnKey(key)) values[key] = value
      else if ((secretKeys as string[]).includes(key)) {
        if (value) stored[key as CredentialSecretField] = String(value)
        else delete stored[key as CredentialSecretField]
      } else fields[key] = value
    }
    if (pairsChange) {
      const old = stored.pairs ?? {}
      const next: Record<string, string> = {}
      fields.pairs = (data.pairs as { name: string; value: string; secret: boolean }[]).map((p) => {
        const name = p.name.trim()
        if (!p.secret) return { name, value: p.value, secret: false, hasValue: !!p.value }
        const value = p.value || old[name] || ''
        if (value) next[name] = value
        return { name, value: '', secret: true, hasValue: !!value }
      })
      stored.pairs = next
    }
    if (touchesSecrets) {
      const set = Object.keys(stored).filter(
        (k) => k !== 'pairs' && stored[k as CredentialSecretField]
      )
      fields.$secrets = set
      const empty = !set.length && !Object.keys(stored.pairs ?? {}).length
      values.secrets = empty ? '' : this.m.secrets.encrypt(JSON.stringify(stored))
    }
    values.fields = JSON.stringify(fields)
    return values
  }

  protected find(id: string): CredentialRow {
    const row = this.db.select().from(credentials).where(eq(credentials.id, id)).get()
    if (!row) throw new NotFoundError('Доступ', id)
    return row
  }

  /** One decrypted secret of a credential; '' when it isn't stored. */
  protected secretValue(row: CredentialRow, field: CredentialCopyField): string {
    if (field === 'secret') return this.m.secrets.decrypt(row.secret)
    if (typeof field === 'object') return this.secretsOf(row).pairs?.[field.pair.trim()] ?? ''
    return this.secretsOf(row)[field] ?? ''
  }

  /**
   * Calendar: an API key's «діє до» and a domain's «продовжити до» — 14 and 3 days before and on the day. Accesses
   * of a client or project in the trash stay off the calendar.
   */
  calendarFeed(from: number, to: number): CalendarItem[] {
    const rows = this.db
      .select({
        c: credentials,
        projectDeleted: projects.deletedAt,
        clientDeleted: clients.deletedAt
      })
      .from(credentials)
      .leftJoin(projects, eq(projects.id, credentials.projectId))
      .leftJoin(clients, eq(clients.id, credentials.clientId))
      .where(inArray(credentials.kind, ['apiKey', 'hosting']))
      .all()
    const items: CalendarItem[] = []
    for (const { c, projectDeleted, clientDeleted } of rows) {
      if ((c.projectId && projectDeleted) || (c.clientId && clientDeleted)) continue
      const cred = this.toCredential(c, new Map())
      const term = cred.kind === 'apiKey' ? cred.fields.expiresAt : cred.fields.renewAt
      if (!term) continue
      const owner: { type: EntityType; id: string } = c.projectId
        ? { type: 'project', id: c.projectId }
        : { type: 'client', id: c.clientId! }
      const what =
        cred.kind === 'apiKey'
          ? `спливає ключ «${cred.label}»`
          : `продовжити ${cred.fields.domain ? `домен ${cred.fields.domain}` : `«${cred.label}»`}`
      for (const days of TERM_REMINDERS) {
        const at = addDays(term, -days)
        if (at < from || at > to) continue
        const when = days === 0 ? 'Сьогодні' : `Через ${days} ${days === 3 ? 'дні' : 'днів'}`
        items.push({
          key: `credential:${c.id}:${days}`,
          source: 'credential',
          ref: owner,
          title: `${when} ${cred.kind === 'apiKey' ? what : `— ${what}`}`,
          startAt: at,
          endAt: null,
          allDay: true,
          color: FEED_COLOR.credential,
          done: false
        })
      }
    }
    return items
  }
}
