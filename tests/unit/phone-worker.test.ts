/**
 * The «Телефон» Worker over a fake D1 (better-sqlite3): who may write and read, chunked uploads, the atomic switch of
 * the current snapshot, the single writer, and the security headers. The clients are the shared ones the app and the
 * phone use.
 */
import { describe, expect, it } from 'vitest'
import {
  PhoneHttpError,
  PhoneReader,
  PhoneWriter,
  type PhoneFetch
} from '@shared/domain/phone/client'
import { newDataKey, sealSnapshot, sha256 } from '@shared/domain/phone/crypto'
import { randomToken, toBase64Url } from '@shared/domain/phone/encoding'
import { chunkRoute, CHUNK_PLAIN_BYTES, ROUTES } from '@shared/domain/phone/protocol'
import { SNAPSHOT_FORMAT } from '@shared/domain/phone/snapshot'
import { handle } from '../../cloud/src/worker'
import { fakeCloud, ORIGIN, type FakeCloud } from './support/phone'

const INSTALL = 'AAAAAAAAAAAAAAAAAAAAAA'
const OTHER = 'BBBBBBBBBBBBBBBBBBBBBB'

const snapshotJson = (note: string): string =>
  JSON.stringify({
    format: SNAPSHOT_FORMAT,
    protocol: 1,
    createdAt: 1,
    appVersion: 't',
    sections: { notes: [{ id: 'n', updatedAt: 1, tags: [], title: note, body: '', folder: '' }] }
  })

interface Setup {
  cloud: FakeCloud
  writer: PhoneWriter
  reader: PhoneReader
  key: string
  read: string
}

async function ready(): Promise<Setup> {
  const cloud = fakeCloud()
  const writer = new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, INSTALL)
  const key = newDataKey()
  const read = randomToken()
  await writer.claim(false)
  await writer.setReader(await sha256(read))
  return {
    cloud,
    writer,
    key,
    read,
    reader: new PhoneReader(cloud.fetch, { url: ORIGIN, read, key })
  }
}

const raw = (
  cloud: FakeCloud,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  token: string | null,
  body?: string
): Promise<Response> =>
  handle(
    new Request(`${ORIGIN}${path}`, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
      body: method === 'GET' ? undefined : body
    }),
    cloud.env
  )

describe('the Worker: who may do what', () => {
  it('no owner key set — nothing can be written; a wrong key or no key — 401', async () => {
    const cloud = fakeCloud()
    const noKey = { ...cloud.env, OWNER_KEY: undefined }
    const res = await handle(
      new Request(`${ORIGIN}${ROUTES.status}`, {
        headers: { authorization: `Bearer ${cloud.owner}` }
      }),
      noKey
    )
    expect(res.status).toBe(503)
    expect((await raw(cloud, 'GET', ROUTES.status, randomToken())).status).toBe(401)
    expect((await raw(cloud, 'GET', ROUTES.status, null)).status).toBe(401)
    expect((await raw(cloud, 'DELETE', ROUTES.data, null)).status).toBe(401)
  })

  it('the phone reads but can never write, and the owner key is not a read token', async () => {
    const { cloud, writer, key, read, reader } = await ready()
    await writer.publish(await sealSnapshot(snapshotJson('one'), key))
    expect((await reader.load())?.snapshot.sections.notes?.[0].title).toBe('one')
    for (const [m, p] of [
      ['POST', ROUTES.snapshots],
      ['PUT', ROUTES.reader],
      ['POST', ROUTES.claim],
      ['DELETE', ROUTES.data],
      ['GET', ROUTES.status]
    ] as const)
      expect((await raw(cloud, m, p, read, '{}')).status).toBe(401)
    expect((await raw(cloud, 'GET', ROUTES.current, cloud.owner)).status).toBe(401)
    const evil = new PhoneWriter(cloud.fetch, ORIGIN, read, INSTALL)
    await expect(evil.publish(await sealSnapshot('{}', key))).rejects.toMatchObject({ status: 401 })
    expect((await reader.load())?.snapshot.sections.notes?.[0].title).toBe('one')
  })

  it('a missing or malformed Authorization is refused before any D1 query', async () => {
    const cloud = fakeCloud()
    const before = cloud.env.DB.queries
    expect((await raw(cloud, 'GET', ROUTES.current, null)).status).toBe(401)
    const bad = await handle(
      new Request(`${ORIGIN}${chunkRoute('A'.repeat(22), 0)}`, {
        headers: { authorization: 'Bearer short' }
      }),
      cloud.env
    )
    expect(bad.status).toBe(401)
    expect((await raw(cloud, 'POST', ROUTES.snapshots, null, '{}')).status).toBe(401)
    expect(cloud.env.DB.queries).toBe(before)
  })

  it('no reader registered or a wrong token — the phone gets 401', async () => {
    const { cloud, writer, key } = await ready()
    await writer.publish(await sealSnapshot(snapshotJson('x'), key))
    const stranger = new PhoneReader(cloud.fetch, { url: ORIGIN, read: randomToken(), key })
    await expect(stranger.current()).rejects.toMatchObject({ status: 401 })
    await writer.setReader(null)
    expect((await raw(cloud, 'GET', ROUTES.current, null)).status).toBe(401)
  })
})

describe('the Worker: snapshots', () => {
  it('a chunked snapshot goes up and comes back decrypted', async () => {
    const { cloud, writer, key, reader } = await ready()
    const noise = new Uint8Array(Math.round(CHUNK_PLAIN_BYTES * 1.3))
    for (let i = 0; i < noise.length; i += 65536)
      crypto.getRandomValues(noise.subarray(i, i + 65536))
    const big = 'ж' + toBase64Url(noise)
    const sealed = await sealSnapshot(snapshotJson(big), key)
    expect(sealed.chunks.length).toBeGreaterThan(1)
    await writer.publish(sealed)
    const loaded = await reader.load()
    expect(loaded?.meta.chunks).toBe(sealed.chunks.length)
    expect(loaded?.snapshot.sections.notes?.[0].title).toBe(big)
    expect(await reader.load(loaded?.meta.id ?? null)).toBeNull()
    expect(cloud.env.DB.count('chunks')).toBe(sealed.chunks.length)
  })

  it('readers see the old snapshot until the new one is committed; only current and previous are kept', async () => {
    const { cloud, writer, key, read, reader } = await ready()
    await writer.publish(await sealSnapshot(snapshotJson('v1'), key))
    const next = await sealSnapshot(snapshotJson('v2'), key)
    // The upload without its commit.
    const owner = (path: string, method: 'POST' | 'PUT', body: string): Promise<Response> =>
      raw(cloud, method, path, cloud.owner, body)
    await owner(
      ROUTES.snapshots,
      'POST',
      JSON.stringify({ installId: INSTALL, id: next.id, chunks: 1 })
    )
    await owner(chunkRoute(next.id, 0), 'PUT', next.chunks[0])
    expect((await reader.load())?.snapshot.sections.notes?.[0].title).toBe('v1')
    // A pending chunk is not readable either.
    expect((await raw(cloud, 'GET', chunkRoute(next.id, 0), read)).status).toBe(404)
    await owner(
      `${ROUTES.snapshots}/${next.id}/commit`,
      'POST',
      JSON.stringify({ installId: INSTALL })
    )
    expect((await reader.load())?.snapshot.sections.notes?.[0].title).toBe('v2')
    await writer.publish(await sealSnapshot(snapshotJson('v3'), key))
    await writer.publish(await sealSnapshot(snapshotJson('v4'), key))
    expect(cloud.env.DB.count('snapshots')).toBe(2)
    expect(cloud.env.DB.count('chunks')).toBe(2)
  })

  it('a commit with a chunk missing is refused; limits are enforced', async () => {
    const { cloud, key } = await ready()
    const sealed = await sealSnapshot(snapshotJson('x'), key)
    const post = (path: string, body: unknown): Promise<Response> =>
      raw(cloud, 'POST', path, cloud.owner, JSON.stringify(body))
    expect(
      (await post(ROUTES.snapshots, { installId: INSTALL, id: sealed.id, chunks: 2 })).status
    ).toBe(200)
    await raw(cloud, 'PUT', chunkRoute(sealed.id, 0), cloud.owner, sealed.chunks[0])
    const commit = await post(`${ROUTES.snapshots}/${sealed.id}/commit`, { installId: INSTALL })
    expect(commit.status).toBe(409)
    expect(await commit.json()).toEqual({ error: 'incomplete' })
    expect((await raw(cloud, 'PUT', chunkRoute(sealed.id, 5), cloud.owner, 'abc')).status).toBe(400)
    expect(
      (await raw(cloud, 'PUT', chunkRoute(sealed.id, 1), cloud.owner, 'not base64!')).status
    ).toBe(400)
    const huge = 'A'.repeat(1_500_000)
    expect((await raw(cloud, 'PUT', chunkRoute(sealed.id, 1), cloud.owner, huge)).status).toBe(413)
    expect(
      (await post(ROUTES.snapshots, { installId: INSTALL, id: 'x'.repeat(22), chunks: 99 })).status
    ).toBe(413)
    expect(
      (await post(ROUTES.snapshots, { installId: INSTALL, id: 'short', chunks: 1 })).status
    ).toBe(400)
  })
})

describe('the Worker: one writer', () => {
  it('another installation is refused until it takes over; taking over wipes the old data', async () => {
    const { cloud, writer, key, reader } = await ready()
    await writer.publish(await sealSnapshot(snapshotJson('installed'), key))
    const dev = new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, OTHER)
    await expect(dev.claim(false)).rejects.toMatchObject({ status: 409, code: 'other-writer' })
    await expect(dev.publish(await sealSnapshot('{}', key))).rejects.toBeInstanceOf(PhoneHttpError)
    expect((await dev.claim(true)).writer).toBe(OTHER)
    // The first phone's token is gone with the other copy's data.
    await expect(reader.current()).rejects.toMatchObject({ status: 401 })
    expect(cloud.env.DB.count('snapshots')).toBe(0)
    await expect(writer.publish(await sealSnapshot('{}', key))).rejects.toMatchObject({
      status: 409
    })
  })

  it('«wipe» removes everything', async () => {
    const { cloud, writer, key } = await ready()
    await writer.publish(await sealSnapshot(snapshotJson('x'), key))
    await writer.wipe()
    expect(
      cloud.env.DB.count('meta') + cloud.env.DB.count('snapshots') + cloud.env.DB.count('chunks')
    ).toBe(0)
  })
})

describe('the Worker: headers', () => {
  it('API answers: strict CSP, no-store, no CORS; the app: its CSP and the asset itself', async () => {
    const cloud = fakeCloud()
    const res = await raw(cloud, 'GET', ROUTES.status, cloud.owner)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('access-control-allow-origin')).toBeNull()
    const env = {
      ...cloud.env,
      ASSETS: {
        fetch: async (): Promise<Response> =>
          new Response('<html></html>', {
            headers: { 'content-type': 'text/html', 'access-control-allow-origin': '*' }
          })
      }
    }
    const page = await handle(new Request(`${ORIGIN}/`), env)
    expect(await page.text()).toBe('<html></html>')
    const csp = page.headers.get('content-security-policy') ?? ''
    expect(csp).toContain("script-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain('unsafe')
    expect(page.headers.get('access-control-allow-origin')).toBeNull()
    expect(page.headers.get('permissions-policy')).toContain('camera=(self)')
  })

  it('every client error is JSON with a code, never a stack', async () => {
    const cloud = fakeCloud()
    const fetchFn: PhoneFetch = cloud.fetch
    const res = await fetchFn(`${ORIGIN}/api/v1/nope`, {
      method: 'GET',
      headers: { authorization: `Bearer ${cloud.owner}` }
    })
    expect(res.status).toBe(404)
    expect(JSON.parse(await res.text())).toEqual({ error: 'not-found' })
  })
})
