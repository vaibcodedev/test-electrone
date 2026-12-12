import { describe, expect, it, vi } from 'vitest'
import { hasUnreadableSecrets } from '@main/services/backup-secrets'

vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const opens = { decrypt: (s: string): string => s }
const refuses = {
  decrypt: (): string => {
    throw new Error('other computer')
  }
}
const mixed = {
  decrypt: (s: string): string => {
    if (s === 'enc:bad') throw new Error('other computer')
    return s
  }
}

describe('hasUnreadableSecrets', () => {
  it('does not warn when every secret opens', () => {
    expect(hasUnreadableSecrets(['enc:a', 'enc:b'], opens)).toBe(false)
  })

  it('warns when at least one secret does not open', () => {
    expect(hasUnreadableSecrets(['enc:a', 'enc:bad'], mixed)).toBe(true)
    expect(hasUnreadableSecrets(['enc:a'], refuses)).toBe(true)
  })

  it('does not warn when there is nothing encrypted', () => {
    expect(hasUnreadableSecrets([], refuses)).toBe(false)
  })
})
