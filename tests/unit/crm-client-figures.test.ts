/**
 * Money windows of a client tile on /clients: the client's own currency first, other currencies as «+N», overdue
 * payments named «Прострочено», and no broken tooltip when nothing else is awaited.
 */
import { describe, expect, it } from 'vitest'
import type { ClientSummary } from '@shared/domain/crm'
import { clientFigures, clientProjectsLine } from '@/domains/crm/model/client-figures'

const NBSP = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g')
const sp = (s: unknown): string => String(s).replace(NBSP, ' ')

const client = (patch: Partial<ClientSummary>): ClientSummary =>
  ({
    currency: 'USD',
    projectCount: 2,
    activeProjectCount: 1,
    paid: {},
    outstanding: {},
    overduePayments: 0,
    overdue: {},
    ...patch
  }) as ClientSummary

describe('clientFigures', () => {
  it('no projects — no windows', () => {
    expect(clientFigures(client({ projectCount: 0 }))).toEqual([])
  })

  it('whole sums without kopecks, the exact ones in the title', () => {
    const [paid, waiting] = clientFigures(client({ paid: { USD: 12_400 }, outstanding: {} }))
    expect(sp(paid.value)).toBe('12 400 USD')
    expect(sp(paid.title)).toBe('12 400,00 USD')
    expect(waiting).toMatchObject({ label: 'Чекаємо', value: 'нічого', tone: 'muted' })
  })

  it("the client's own currency goes first, the rest is «+N»", () => {
    const [paid] = clientFigures(client({ currency: 'UAH', paid: { USD: 10, UAH: 500_000 } }))
    expect(sp(paid.value)).toMatch(/тис/)
    expect(paid.more).toBe(1)
  })

  it('overdue: «Прострочено» in warn, the whole awaited sum in the tooltip', () => {
    const [, overdue] = clientFigures(
      client({ outstanding: { USD: 2000 }, overduePayments: 1, overdue: { USD: 500 } })
    )
    expect(overdue).toMatchObject({ label: 'Прострочено', tone: 'warn' })
    expect(sp(overdue.title)).toBe('500,00 USD · усього чекаємо 2 000,00 USD')
  })

  it('overdue with nothing else awaited: no dangling «усього чекаємо»', () => {
    const [, overdue] = clientFigures(client({ overduePayments: 1, overdue: { EUR: 500 } }))
    expect(sp(overdue.title)).toBe('500,00 EUR')
  })
})

describe('clientProjectsLine', () => {
  it('says how many projects are at work', () => {
    expect(clientProjectsLine(client({ projectCount: 0 }))).toBeNull()
    expect(clientProjectsLine(client({ projectCount: 3, activeProjectCount: 0 }))).toBe('3 проєкти')
    expect(clientProjectsLine(client({ projectCount: 1, activeProjectCount: 1 }))).toBe(
      '1 проєкт у роботі'
    )
    expect(clientProjectsLine(client({ projectCount: 3, activeProjectCount: 2 }))).toBe(
      '2 у роботі з 3'
    )
  })
})
