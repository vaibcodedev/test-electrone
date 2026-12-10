/** «Телефон» in unit tests: the real Worker handler over a fake D1, reached through the clients' fetch port. */
import type { PhoneFetch } from '@shared/domain/phone/client'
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
