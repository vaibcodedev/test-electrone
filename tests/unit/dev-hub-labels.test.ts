/** Words of a project's page: the mentions headline and the dependency summary agree with the number in Ukrainian. */
import { describe, expect, it } from 'vitest'
import type { DepsReport } from '@shared/domain/dev-deps'
import { mentionsHeadline } from '@/domains/dev/model/hub'
import { depsClean, outdatedHint, severityHint } from '@/domains/dev/model/deps'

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

describe('dependency tiles', () => {
  const report: DepsReport = {
    checkedAt: 0,
    outdated: [
      { name: 'a', current: '1.0.0', wanted: '1.0.0', latest: '2.0.0', kind: 'major' },
      { name: 'b', current: '1.0.0', wanted: '1.0.0', latest: '3.0.0', kind: 'major' },
      { name: 'c', current: '1.0.0', wanted: '1.0.1', latest: '1.0.1', kind: 'patch' }
    ],
    outdatedError: null,
    vulnerabilities: { critical: 1, high: 2, moderate: 0, low: 1, info: 0, total: 4 },
    auditError: null
  }

  it('says what the figures are made of, only the kinds there are', () => {
    expect(outdatedHint(report)).toBe('з них major — 2')
    expect(outdatedHint({ ...report, outdated: report.outdated!.slice(2) })).toBe(
      'лише minor і patch'
    )
    expect(severityHint(report)).toBe('висока 2 · низька 1')
    expect(depsClean(report)).toBe(false)
  })

  it('nothing outdated and nothing vulnerable is «Усе актуально»; an unknown audit is not', () => {
    const clean = {
      ...report,
      outdated: [],
      vulnerabilities: { critical: 0, high: 0, moderate: 0, low: 0, info: 0, total: 0 }
    }
    expect(depsClean(clean)).toBe(true)
    expect(outdatedHint(clean)).toBe('усі пакети актуальні')
    expect(severityHint(clean)).toBe('не знайдено')
    expect(depsClean({ ...clean, vulnerabilities: null })).toBe(false)
  })
})
