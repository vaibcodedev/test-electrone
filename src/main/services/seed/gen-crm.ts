/**
 * Generated sections for «Усі стани» and «Багато»: clients, projects, payments, time, accesses.
 * One project carries the long nested lists (payments, time over ten weeks, accesses of every kind).
 * Accesses hold made-up demo values on example.com — never anything real.
 */
import { CURRENCIES } from '@shared/domain/crm'
import { BILLING_TYPES } from '@shared/domain/crm/billing'
import { CLIENT_STATUSES } from '@shared/domain/crm/clients'
import { PROJECT_STATUSES } from '@shared/domain/crm/projects'
import { PAYMENT_STATUSES } from '@shared/domain/crm/work'
import type { CredentialInput } from '@shared/domain/credentials'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, DUE_DAYS, fillOf, textOf, titleOf } from './vary'

const PEOPLE = [
  'Олена Коваль',
  'Mark Stone',
  'Ірина Бойко',
  'Studio Nord',
  'Петро Іваненко',
  'Lisa Wong'
]

async function clients(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'side', CLIENT_STATUSES.length + 2)
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const name = titleOf(ctx, i, cycle(PEOPLE, i), ctx.max.name)
    ctx.put(
      'client',
      await add(
        api.clients.create(
          bare
            ? { name }
            : {
                name,
                company: i % 2 ? `Компанія ${i + 1}` : '',
                email: `client${i + 1}@example.com`,
                phone: i % 3 ? '+380 50 000 00 00' : '',
                notes: textOf(ctx, i, ctx.max.note),
                status: cycle(CLIENT_STATUSES, i),
                currency: cycle(CURRENCIES, i),
                defaultBilling: cycle(BILLING_TYPES, i),
                defaultRate: 20 + (i % 5) * 10,
                country: cycle(['Україна', 'USA', 'Poland', 'Germany'], i),
                rating: i % 6 ? i % 6 : null
              }
        )
      )
    )
  }
}

async function projects(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const clientIds = ctx.ids('client')
  const n = countOf(ctx, 'side', PROJECT_STATUSES.length + 3)
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const day = cycle(DUE_DAYS, i)
    const title = titleOf(ctx, i, `Проєкт ${cycle(['лендинг', 'магазин', 'дашборд', 'бот'], i)}`)
    ctx.put(
      'project',
      await add(
        api.projects.create(
          bare
            ? { title }
            : {
                title,
                clientId: clientIds.length ? cycle(clientIds, i) : null,
                description: textOf(ctx, i, ctx.max.note),
                status: cycle(PROJECT_STATUSES, i),
                billing: cycle(BILLING_TYPES, i),
                rate: 30 + (i % 4) * 5,
                fixedPrice: 500 + i * 100,
                currency: cycle(CURRENCIES, i),
                ...(i % 2 ? { budgetHours: 40 } : {}),
                startAt: ctx.at(-30 - i, 9),
                dueAt: day === null ? null : ctx.at(day, 18),
                repoUrl: i % 2 ? `https://example.com/repo/${i + 1}` : ''
              }
        )
      )
    )
  }
}

/** One access of each kind (8): what each form and row looks like. */
function credential(kind: number, projectId: string, i: number): CredentialInput {
  const base = { projectId, label: `Доступ ${i + 1}`, notes: i % 2 ? 'Демо-доступ' : '' }
  const host = `host${i + 1}.example.com`
  switch (kind % 8) {
    case 0:
      return {
        ...base,
        kind: 'account',
        url: 'https://example.com/login',
        login: 'demo',
        secret: 'demo-password',
        totp: i % 2 ? 'JBSWY3DPEHPK3PXP' : ''
      }
    case 1:
      return { ...base, kind: 'server', host, port: 22, login: 'root', secret: 'demo-password' }
    case 2:
      return {
        ...base,
        kind: 'database',
        engine: 'postgresql',
        host,
        port: 5432,
        database: 'app',
        login: 'app',
        secret: 'demo-password'
      }
    case 3:
      return { ...base, kind: 'ftp', host, login: 'ftp', secret: 'demo-password' }
    case 4:
      return {
        ...base,
        kind: 'apiKey',
        service: 'Demo API',
        secret: `demo-key-${i}`,
        expiresAt: i % 2 ? Date.now() - 86_400_000 : null
      }
    case 5:
      return {
        ...base,
        kind: 'hosting',
        url: 'https://example.com',
        login: 'demo',
        secret: 'demo-password',
        domain: 'example.com'
      }
    case 6:
      return { ...base, kind: 'mail', host, login: 'mail@example.com', secret: 'demo-password' }
    default:
      return { ...base, kind: 'other', pairs: [{ name: 'PIN', value: '0000', secret: true }] }
  }
}

async function projectWork(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const project = await add(
    api.projects.create({
      title: 'Проєкт із довгою історією',
      clientId: ctx.ids('client')[1] ?? null,
      billing: 'hourly',
      rate: 40,
      currency: 'USD',
      budgetHours: 120,
      startAt: ctx.at(-80, 9)
    })
  )
  ctx.put('project', project)
  const k = countOf(ctx, 'nested', PAYMENT_STATUSES.length * 2)
  for (let i = 0; i < k; i++) {
    const day = cycle([-40, -10, -2, 0, 3, 20], i)
    const status = cycle(PAYMENT_STATUSES, i)
    await add(
      api.payments.create({
        projectId: project.id,
        amount: 100 + i * 25,
        currency: cycle(['USD', 'USD', 'EUR', 'UAH'] as const, i),
        status,
        dueAt: ctx.at(day, 12),
        ...(status === 'paid' ? { paidAt: ctx.at(Math.min(day, 0), 12) } : {}),
        note: i % 3 ? '' : `Етап ${i + 1}`
      })
    )
  }
  // Time over the last ten weeks: «Час» charts and «Підсумки тижня».
  for (let i = 0; i < k; i++) {
    const day = -Math.floor((i * 70) / k)
    await add(
      api.time.create({
        projectId: project.id,
        startedAt: ctx.at(day, 9 + (i % 6)),
        endedAt: ctx.at(day, 10 + (i % 6), 30),
        description: i % 4 ? `Робота ${i + 1}` : '',
        billable: i % 5 !== 0
      })
    )
  }
  const nCreds = countOf(ctx, 'nested', 8)
  for (let i = 0; i < nCreds; i++) await add(api.credentials.create(credential(i, project.id, i)))
  // Timer records (the «Час» tile, «Підсумки тижня»): this week and the five before it.
  for (let i = 0; i < k; i++) {
    const day = -Math.floor((i * 42) / k)
    await add(
      api.timer.create({
        type: 'project',
        id: project.id,
        description: i % 3 ? '' : `Сесія ${i + 1}`,
        startedAt: ctx.at(day, 13 + (i % 4)),
        endedAt: ctx.at(day, 14 + (i % 4), 15),
        billable: i % 4 !== 0
      })
    )
  }
}

export const CRM_STEPS: readonly SeedStep[] = [
  { label: 'Клієнти', run: clients },
  { label: 'Проєкти', run: projects },
  { label: 'Оплати, час і доступи', run: projectWork }
]
