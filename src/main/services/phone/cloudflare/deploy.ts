/**
 * Setting up and updating «Телефон» on the person's Cloudflare, step by step: account → names → D1 → schema →
 * workers.dev → files → Worker. Every step reads the record first and saves what it made, so a run that stopped
 * (offline, a limit, a closed Vault) continues where it stopped. Vault only ever touches what its record names: a
 * Worker and a database under a random name it checked as free on the account before taking it.
 */
import { randomBytes } from 'node:crypto'
import type { PhoneCloudStep } from '@shared/domain/phone/cloud'
import type { PhoneCloudConfig } from '../../../core/config-shape'
import { UserError } from '../../../core/util'
import { assetHash, type PhoneBundle } from './bundle'
import { CF, CloudflareError, type Account, type CloudflareClient } from './client'
import { ACCOUNT_GONE, CloudPartMissing, NO_ACCOUNT, NO_SUBDOMAIN, OTHER_ACCOUNT } from './errors'

/** Keep equal to cloud/wrangler.jsonc (used by `wrangler dev`). */
export const WORKER_COMPATIBILITY_DATE = '2026-10-01'
export const WORKER_MODULE = 'worker.js'
const MIGRATIONS_TABLE = 'd1_migrations'
const ATTEMPTS = 5

export interface DeployContext {
  client: CloudflareClient
  record(): PhoneCloudConfig | null
  save(record: PhoneCloudConfig | null): void
  step(step: PhoneCloudStep): void
  /** 8 characters a–z, 0–9 (tests pass their own). */
  suffix?: () => string
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'
export const randomSuffix = (): string =>
  Array.from(randomBytes(8), (b) => ALPHABET[b % ALPHABET.length]).join('')

export type AccountChoice = { account: string } | { choices: Account[] }

/**
 * The account to use: the one already in the record, the one asked for, the only one — or the list to ask from.
 * What Vault created in one account is never silently left behind for another: a token that does not see it, or a
 * choice of another account, is refused until that storage is deleted or forgotten.
 */
export async function chooseAccount(ctx: DeployContext, wanted?: string): Promise<AccountChoice> {
  ctx.step('account')
  const accounts = await ctx.client.accounts()
  if (accounts.length === 0) throw new UserError(NO_ACCOUNT)
  const has = (id: string): boolean => accounts.some((a) => a.id === id)
  const saved = ctx.record()?.accountId
  if (saved && (!has(saved) || (wanted && wanted !== saved))) throw new UserError(OTHER_ACCOUNT)
  if (saved) return { account: saved }
  if (wanted) {
    if (!has(wanted)) throw new UserError(ACCOUNT_GONE)
    return { account: wanted }
  }
  return accounts.length === 1 ? { account: accounts[0].id } : { choices: accounts }
}

/** The record for this account; a new one takes a name no Worker and no database of the account has. */
export async function reserve(ctx: DeployContext, account: string): Promise<PhoneCloudConfig> {
  const saved = ctx.record()
  if (saved) {
    if (saved.accountId !== account) throw new UserError(OTHER_ACCOUNT)
    return saved
  }
  const scripts = await ctx.client.scripts(account)
  for (let i = 0; i < ATTEMPTS; i++) {
    const name = `vault-phone-${(ctx.suffix ?? randomSuffix)()}`
    if (scripts.includes(name)) continue
    if ((await ctx.client.databasesNamed(account, name)).length > 0) continue
    const record: PhoneCloudConfig = {
      accountId: account,
      scriptName: name,
      databaseName: name,
      databaseId: null,
      subdomain: null,
      uploaded: false,
      version: null
    }
    ctx.save(record)
    return record
  }
  throw new Error('no free name')
}

/**
 * `create: false` — the update Vault runs by itself: what is gone from the account (deleted in the dashboard) is not
 * made again, the run stops with CloudPartMissing and the person decides («Оновити сховище»).
 */
export interface DeployOptions {
  create: boolean
}

export async function ensureDatabase(
  ctx: DeployContext,
  rec: PhoneCloudConfig,
  { create }: DeployOptions = { create: true }
): Promise<PhoneCloudConfig> {
  ctx.step('database')
  const { client } = ctx
  if (rec.databaseId && (await client.database(rec.accountId, rec.databaseId))) return rec
  if (!create) throw new CloudPartMissing()
  // Under the reserved name it can only be Vault's own: created when the answer got lost.
  const [found] = await client.databasesNamed(rec.accountId, rec.databaseName)
  const db = found ?? (await client.createDatabase(rec.accountId, rec.databaseName))
  const next = { ...rec, databaseId: db.uuid }
  ctx.save(next)
  return next
}

const quote = (s: string): string => `'${s.replace(/'/g, "''")}'`

/** The migrations not applied yet, each with its row in d1_migrations (the table `wrangler d1 migrations` keeps). */
export async function migrate(
  ctx: DeployContext,
  rec: PhoneCloudConfig,
  bundle: PhoneBundle
): Promise<void> {
  ctx.step('schema')
  const id = rec.databaseId
  if (!id) throw new Error('no database')
  const q = (sql: string): Promise<Record<string, unknown>[][]> =>
    ctx.client.query(rec.accountId, id, sql)
  await q(
    `CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE}(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL);`
  )
  const [rows = []] = await q(`SELECT name FROM ${MIGRATIONS_TABLE} ORDER BY id`)
  const applied = new Set(rows.map((r) => String(r.name)))
  for (const m of bundle.migrations) {
    if (applied.has(m.name)) continue
    await q(`${m.sql}\nINSERT INTO ${MIGRATIONS_TABLE} (name) VALUES (${quote(m.name)});`)
  }
}

/** The account's workers.dev subdomain, registered when it has none yet. */
export async function ensureSubdomain(
  ctx: DeployContext,
  rec: PhoneCloudConfig,
  { create }: DeployOptions = { create: true }
): Promise<PhoneCloudConfig> {
  ctx.step('address')
  const { client } = ctx
  let sub = await client.subdomain(rec.accountId)
  if (!sub && !create) throw new CloudPartMissing()
  for (let i = 0; !sub && i < ATTEMPTS; i++) {
    try {
      sub = await client.createSubdomain(rec.accountId, `vault-${(ctx.suffix ?? randomSuffix)()}`)
    } catch (e) {
      if (!(e instanceof CloudflareError && e.has(CF.subdomainTaken))) throw e
    }
  }
  if (!sub) throw new UserError(NO_SUBDOMAIN)
  const next = { ...rec, subdomain: sub }
  ctx.save(next)
  return next
}

/** A claim of the session token (a JWT) — whether files go one per request. */
function singleUploads(jwt: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split('.')[1] ?? '', 'base64url').toString()) as {
      wrangler_single_asset_uploads?: unknown
    }
    return payload.wrangler_single_asset_uploads === true
  } catch {
    return false
  }
}

/** The phone app's files (direct upload): only the ones Cloudflare does not have yet. The completion token. */
export async function uploadFiles(
  ctx: DeployContext,
  rec: PhoneCloudConfig,
  bundle: PhoneBundle
): Promise<string> {
  ctx.step('files')
  const byHash = new Map<string, PhoneBundle['assets'][number]>()
  const manifest: Record<string, { hash: string; size: number }> = {}
  for (const a of bundle.assets) {
    const hash = assetHash(a.path, a.data)
    byHash.set(hash, a)
    manifest[a.path] = { hash, size: a.data.length }
  }
  const { client } = ctx
  const session = await client.uploadSession(rec.accountId, rec.scriptName, manifest)
  if (session.buckets.every((b) => b.length === 0)) return session.jwt
  const single = singleUploads(session.jwt)
  let done: string | null = null
  for (const bucket of session.buckets) {
    const files = bucket.map((hash) => {
      const a = byHash.get(hash)
      if (!a) throw new Error('cloudflare asked for an unknown file')
      return { hash, a }
    })
    if (single) {
      for (const { hash, a } of files)
        done =
          (await client.uploadOne(rec.accountId, session.jwt, {
            hash,
            data: a.data,
            type: a.type
          })) ?? done
    } else {
      const parts = files.map(({ hash, a }) => ({
        hash,
        base64: Buffer.from(a.data).toString('base64'),
        type: a.type
      }))
      done = (await client.uploadBucket(rec.accountId, session.jwt, parts)) ?? done
    }
  }
  if (!done) throw new CloudflareError(200, [])
  return done
}

/**
 * The Worker with its bindings: the database, the files (served after the Worker adds its headers; unknown paths get
 * the app — the phone app routes itself) and the owner key as a secret. Then its workers.dev address is switched on.
 */
export async function deployWorker(
  ctx: DeployContext,
  rec: PhoneCloudConfig,
  bundle: PhoneBundle,
  owner: string,
  assets: string
): Promise<PhoneCloudConfig> {
  ctx.step('worker')
  if (!rec.databaseId) throw new Error('no database')
  await ctx.client.putWorker(rec.accountId, rec.scriptName, {
    metadata: {
      main_module: WORKER_MODULE,
      compatibility_date: WORKER_COMPATIBILITY_DATE,
      bindings: [
        { type: 'd1', name: 'DB', database_id: rec.databaseId },
        { type: 'assets', name: 'ASSETS' },
        { type: 'secret_text', name: 'OWNER_KEY', text: owner }
      ],
      assets: {
        jwt: assets,
        config: { not_found_handling: 'single-page-application', run_worker_first: true }
      },
      observability: { enabled: false }
    },
    module: { name: WORKER_MODULE, code: bundle.worker }
  })
  const uploaded = { ...rec, uploaded: true }
  ctx.save(uploaded)
  await ctx.client.enableWorkersDev(rec.accountId, rec.scriptName)
  return uploaded
}

export const workerUrl = (rec: PhoneCloudConfig): string =>
  `https://${rec.scriptName}.${rec.subdomain}.workers.dev`

/**
 * Everything after the account is known: database, schema, address, files, Worker. Returns the record and the Worker's
 * address; the caller saves `version` once the storage is really in use (connected, or updated in place).
 */
export async function deploy(
  ctx: DeployContext,
  account: string,
  bundle: PhoneBundle,
  owner: string,
  opts: DeployOptions = { create: true }
): Promise<{ record: PhoneCloudConfig; url: string }> {
  let rec = await reserve(ctx, account)
  // Uploading a Worker of a name the account has no more would make it again.
  if (!opts.create && !(await ctx.client.scripts(rec.accountId)).includes(rec.scriptName))
    throw new CloudPartMissing()
  rec = await ensureDatabase(ctx, rec, opts)
  await migrate(ctx, rec, bundle)
  rec = await ensureSubdomain(ctx, rec, opts)
  const assets = await uploadFiles(ctx, rec, bundle)
  rec = await deployWorker(ctx, rec, bundle, owner, assets)
  return { record: rec, url: workerUrl(rec) }
}

/** «Видалити сховище»: the Worker (only once Vault has uploaded it) and the database Vault created. */
export async function removeCloud(ctx: DeployContext, rec: PhoneCloudConfig): Promise<void> {
  ctx.step('remove')
  if (rec.uploaded) {
    await ctx.client.deleteWorker(rec.accountId, rec.scriptName)
    ctx.save({ ...rec, uploaded: false })
  }
  if (rec.databaseId) await ctx.client.deleteDatabase(rec.accountId, rec.databaseId)
  ctx.save(null)
}
