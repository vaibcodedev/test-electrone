/**
 * Generated sections for «Усі стани» and «Багато»: proposals (every status, sent over the last 90 days for the
 * stats), credits, templates (every situation, versions), portfolio cases, red flags, goals (every metric and
 * period), platform withdrawals over half a year.
 */
import { CREDIT_KINDS } from '@shared/domain/freelance/credits'
import { GOAL_METRICS, GOAL_PERIODS } from '@shared/domain/freelance/goals'
import { BID_TYPES, PROPOSAL_COUNTS, PROPOSAL_STATUSES } from '@shared/domain/freelance/proposals'
import { TEMPLATE_PURPOSES, TEMPLATE_SITUATIONS } from '@shared/domain/freelance/templates'
import type { SeedContext, SeedStep } from './types'
import { countOf, cycle, fillOf, perStatus, phrase, spreadBack, textOf, titleOf } from './vary'

async function proposals(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const platforms = await api.platforms.list()
  if (!platforms.length) return
  // `many`: 40 in every status column of the first platform (Upwork), a few on the others.
  const n = perStatus(ctx, PROPOSAL_STATUSES.length)
  const main = platforms.find((p) => p.kind === 'upwork') ?? platforms[0]
  const niches = ['Next.js', 'Shopify', 'Боти', 'Лендинги', 'Electron']
  for (let i = 0; i < n; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const platform = ctx.scale.kind === 'many' && i % 10 ? main : cycle(platforms, i)
    const jobTitle = titleOf(ctx, i, `Відгук: ${phrase(i)}`)
    const p = await add(
      api.proposals.create(
        bare
          ? { platformId: platform.id, jobTitle }
          : {
              platformId: platform.id,
              jobTitle,
              jobUrl: `https://example.com/job/${i + 1}`,
              jobDescription: textOf(ctx, i, ctx.max.jobPost),
              niche: cycle(niches, i),
              status: cycle(PROPOSAL_STATUSES, i),
              sentAt: spreadBack(ctx, i, n, 90, 10 + (i % 8)),
              credits: 4 + (i % 5) * 4,
              boostCredits: i % 4 === 0 ? 8 : 0,
              bidType: cycle(BID_TYPES, i),
              bidAmount: 200 + (i % 10) * 150,
              coverLetter: textOf(ctx, i + 1, ctx.max.letter),
              clientName: i % 3 ? `Клієнт ${i + 1}` : '',
              clientCountry: cycle(['USA', 'UK', 'Germany', 'Україна'], i),
              clientRating: 1 + (i % 5) * 0.9,
              clientSpent: (i % 7) * 5000,
              paymentVerified: i % 2 === 0,
              proposalsOnJob: cycle(PROPOSAL_COUNTS, i),
              starred: i % 9 === 0
            }
      )
    )
    ctx.put('proposal', p)
  }
  // Contracts from proposals: platform fees, «Гроші на платформах», hired in the funnel.
  const hires = ctx.scale.kind === 'many' ? 8 : 2
  for (const [i, proposalId] of ctx.ids('proposal').slice(0, hires).entries()) {
    const hired = await add(
      api.proposals.hire({
        proposalId,
        title: `Контракт ${i + 1}: ${phrase(i)}`,
        billing: 'fixed',
        amount: 600 + i * 200,
        feePercent: 10
      })
    )
    ctx.put('project', { id: hired.projectId })
    await add(
      api.payments.create({
        projectId: hired.projectId,
        amount: 300 + i * 100,
        status: 'paid',
        paidAt: ctx.at(-i * 9, 12)
      })
    )
  }
  const nCredits = countOf(ctx, 'nested', CREDIT_KINDS.length * 2)
  const upwork = platforms.find((p) => p.kind === 'upwork') ?? platforms[0]
  for (let i = 0; i < nCredits; i++)
    await add(
      api.credits.add({
        platformId: upwork.id,
        kind: cycle(CREDIT_KINDS, i),
        amount: 10 + (i % 8) * 10,
        cost: i % 4 === 0 ? 15 : 0,
        at: spreadBack(ctx, i, nCredits, 90, 11),
        note: i % 3 ? '' : 'Пакет кредитів'
      })
    )
}

async function texts(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const nTemplates = countOf(ctx, 'side', TEMPLATE_SITUATIONS.length + 2)
  for (let i = 0; i < nTemplates; i++) {
    const bare = fillOf(ctx, i) === 'bare'
    const title = titleOf(ctx, i, `Шаблон: ${phrase(i)}`)
    ctx.put(
      'template',
      await add(
        api.templates.create(
          bare
            ? { title, body: '' }
            : {
                title,
                situation:
                  i === nTemplates - 1
                    ? 'Своя ситуація користувача'
                    : cycle(TEMPLATE_SITUATIONS, i),
                purpose: cycle(TEMPLATE_PURPOSES, i),
                trigger: i % 2 ? 'Коли клієнт питає про терміни' : '',
                body: `Привіт, {name}! ${textOf(ctx, i, ctx.max.letter - 40)}`.slice(
                  0,
                  ctx.max.letter
                ),
                versions:
                  i % 3 === 0
                    ? [{ name: 'English', body: 'Hi {name}! Thanks for reaching out.' }]
                    : [],
                note: textOf(ctx, i + 2, ctx.max.note)
              }
        )
      )
    )
  }
  const nCases = countOf(ctx, 'side', 4)
  for (let i = 0; i < nCases; i++)
    ctx.put(
      'case',
      await add(
        api.cases.create({
          title: titleOf(ctx, i, `Кейс: ${phrase(i)}`),
          niche: cycle(['Shopify', 'SaaS', 'Лендинг'], i),
          problem: textOf(ctx, i, ctx.max.note),
          whatDone: textOf(ctx, i + 1, ctx.max.article),
          result: fillOf(ctx, i) === 'bare' ? '' : `Конверсія +${10 + i}%`,
          stack: i % 2 ? 'React, Node, PostgreSQL' : '',
          url: i % 2 ? `https://example.com/case/${i + 1}` : ''
        })
      )
    )
  const nFlags = countOf(ctx, 'side', 6)
  for (let i = 0; i < nFlags; i++)
    ctx.put(
      'redflag',
      await add(
        api.redflags.create({
          title: titleOf(ctx, i, `Тривожна ознака: ${phrase(i)}`),
          signs: textOf(ctx, i, ctx.max.note),
          action: i % 2 ? 'Попросити передоплату' : '',
          severity: 1 + (i % 3)
        })
      )
    )
}

async function goalsAndWithdrawals(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const platforms = await api.platforms.list()
  for (const [i, metric] of GOAL_METRICS.entries())
    for (const period of GOAL_PERIODS)
      await add(
        api.goals.create({
          metric,
          period,
          target: metric.endsWith('rate') ? 30 : metric === 'net_income' ? 3000 : 10 + i * 5,
          platformId: i % 2 && platforms[0] ? platforms[0].id : null,
          active: !(i === 0 && period === 'week')
        })
      )
  const n = countOf(ctx, 'side', 6)
  for (let i = 0; i < n; i++)
    await add(
      api.finance.createWithdrawal({
        platformId: platforms.length ? cycle(platforms, i).id : null,
        amount: 200 + (i % 9) * 120,
        currency: 'USD',
        fee: i % 3 ? 2 : 0,
        rate: 40 + (i % 5) * 0.4,
        receivedCurrency: i % 4 ? 'UAH' : 'USD',
        method: cycle(['Payoneer', 'Wise', 'Картка'], i),
        at: spreadBack(ctx, i, n, 180, 14),
        note: i % 5 ? '' : 'Виплата за місяць'
      })
    )
}

export const FREELANCE_STEPS: readonly SeedStep[] = [
  { label: 'Відгуки й кредити', run: proposals },
  { label: 'Шаблони, кейси, ознаки', run: texts },
  { label: 'Цілі й виплати', run: goalsAndWithdrawals }
]
