/** «Телефон» in unit tests: the real Worker handler over a fake D1, reached through the clients' fetch port. */
import { readFileSync } from 'node:fs'
import type { PhoneFetch } from '@shared/domain/phone/client'
import type { BundleSource, PhoneBundle } from '@main/services/phone/cloudflare/bundle'
import { randomToken } from '@shared/domain/phone/encoding'
import { handle, type Env } from '../../../cloud/src/worker'
import { FakeD1 } from './fake-d1'

export const ORIGIN = 'https://vault-phone.example.workers.dev'

export interface FakeCloud {
  env: Env & { DB: FakeD1 }
  owner: string
  fetch: PhoneFetch
  /** Every request the Worker got: method and path. */
  log: string[]
  /** Makes the next requests fail as if offline. */
  offline: boolean
}

export function fakeCloud(now?: () => number): FakeCloud {
  const owner = randomToken()
  const cloud: FakeCloud = {
    env: { DB: new FakeD1(), OWNER_KEY: owner },
    owner,
    log: [],
    offline: false,
    fetch: async (url, init) => {
      if (cloud.offline) throw new TypeError('fetch failed')
      cloud.log.push(`${init.method} ${new URL(url).pathname}`)
      const res = await handle(
        new Request(url, { method: init.method, headers: init.headers, body: init.body }),
        cloud.env,
        now
      )
      return { status: res.status, text: () => res.text() }
    }
  }
  return cloud
}

/** What the build ships for Cloudflare, in memory: the real migration, a tiny app and Worker. `version` can change. */
export function memoryBundle(
  over: Partial<PhoneBundle> = {}
): BundleSource & { current: PhoneBundle } {
  const enc = new TextEncoder()
  const source = {
    current: {
      version: 'v1',
      worker: 'export default { fetch: () => new Response("ok") }',
      migrations: [
        { name: '0001_init.sql', sql: readFileSync('cloud/migrations/0001_init.sql', 'utf8') }
      ],
      assets: [
        {
          path: '/index.html',
          data: enc.encode('<!doctype html>'),
          type: 'text/html; charset=utf-8'
        },
        { path: '/sw.js', data: enc.encode('self.x=1'), type: 'text/javascript; charset=utf-8' },
        { path: '/icons/icon-192.png', data: new Uint8Array([137, 80, 78, 71]), type: 'image/png' }
      ],
      ...over
    },
    version: (): string | null => source.current.version,
    load: async (): Promise<PhoneBundle> => source.current
  }
  return source
}
