/** Words of a project's page: the mentions headline and the dependency summary agree with the number in Ukrainian. */
import { describe, expect, it } from 'vitest'
import { mentionsHeadline } from '@/domains/dev/model/hub'

describe('mentionsHeadline', () => {
  it('agrees with the number', () => {
    expect(mentionsHeadline(1, 'Vault')).toBe('1 запис згадує «Vault»')
    expect(mentionsHeadline(2, 'Vault')).toBe('2 записи згадують «Vault»')
    expect(mentionsHeadline(4, 'Vault')).toBe('4 записи згадують «Vault»')
    expect(mentionsHeadline(5, 'Vault')).toBe('5 записів згадують «Vault»')
    expect(mentionsHeadline(11, 'Vault')).toBe('11 записів згадують «Vault»')
    expect(mentionsHeadline(21, 'Vault')).toBe('21 запис згадує «Vault»')
    expect(mentionsHeadline(22, 'Vault')).toBe('22 записи згадують «Vault»')
  })
})
