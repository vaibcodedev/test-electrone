/**
 * Generated sections for «Усі стани» and «Багато»: job search. Companies (every size), vacancies (every status,
 * format and site, applied over the last 12 weeks for «Статистика»), interview stages (every kind and status, past
 * and upcoming), resumes, questions (every category, some practised), daily check-ins of the job sites.
 */
import {
  APPLICATION_STATUSES,
  STAGE_KINDS,
  STAGE_STATUSES,
  WORK_FORMATS
} from '@shared/domain/jobs/applications'
import { COMPANY_SIZES } from '@shared/domain/jobs/companies'
import { QUESTION_CATEGORIES } from '@shared/domain/jobs/questions'
import { CURRENCIES } from '@shared/domain/crm'
import type { SeedContext, SeedStep } from './types'
import { cycle, fillOf, perStatus, phrase, spreadBack, textOf, titleOf, countOf } from './vary'

const dayKeyOf = (ts: number): string => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function companies(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'side', COMPANY_SIZES.length + 1)
  for (let i = 0; i < n; i++) {
    const name = titleOf(
      ctx,
      i,
      `${cycle(['Nova', 'Grammarly', 'MacPaw', 'Acme', 'Lumen'], i)} Tech`,
      ctx.max.name
    )
    ctx.put(
      'company',
      await add(
        api.jobs.createCompany(
          fillOf(ctx, i) === 'bare'
            ? { name }
            : {
                name,
                website: `https://example.com/company/${i + 1}`,
                stack: cycle(['React, TS', 'Vue, Go', 'Angular, .NET', ''], i),
                size: cycle(COMPANY_SIZES, i),
                location: cycle(['Київ', 'Львів', 'Remote', ''], i),
                notes: textOf(ctx, i, ctx.max.note),
                rating: i % 6
              }
        )
      )
    )
  }
}

async function applications(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const companyIds = ctx.ids('company')
  const boards = await api.jobs.boards()
  // Resumes: the current one, older versions; sent to some sites.
  const nResumes = countOf(ctx, 'side', 3)
  const resumes: string[] = []
  for (let i = 0; i < nResumes; i++) {
    const cv = await add(
      api.jobs.createResume({
        input: {
          title: `Резюме v${i + 1}`,
          changes: i ? `Що змінено у версії ${i + 1}` : '',
          isCurrent: i === nResumes - 1
        }
      })
    )
    resumes.push(cv.id)
    if (boards[i % Math.max(1, boards.length)] && i % 2 === 0)
      await api.jobs.setResumeUploaded({
        resumeId: cv.id,
        boardId: boards[i % boards.length].id,
        uploaded: true
      })
  }
  // `many`: 40 in every status column of the kanban.
  const n = perStatus(ctx, APPLICATION_STATUSES.length)
  for (let i = 0; i < n; i++) {
    const title = titleOf(
      ctx,
      i,
      `${cycle(['Frontend', 'React', 'Fullstack', 'Node.js'], i)} Developer`
    )
    const status = cycle(APPLICATION_STATUSES, i)
    const app = await add(
      api.jobs.create(
        fillOf(ctx, i) === 'bare'
          ? { title }
          : {
              title,
              companyId: companyIds.length ? cycle(companyIds, i) : null,
              boardId: boards.length ? cycle(boards, i).id : null,
              url: `https://example.com/vacancy/${i + 1}`,
              description: textOf(ctx, i, ctx.max.jobPost),
              status,
              appliedAt: status === 'saved' ? null : spreadBack(ctx, i, n, 84, 11),
              salaryMin: i % 3 ? 1500 + (i % 6) * 500 : null,
              salaryMax: i % 3 ? 2500 + (i % 6) * 500 : null,
              currency: cycle(CURRENCIES, i),
              format: cycle(WORK_FORMATS, i),
              resumeId: resumes.length ? cycle(resumes, i) : null,
              followUpAt: i % 5 === 1 ? ctx.at(cycle([-2, 0, 3], i), 10) : null,
              notes: textOf(ctx, i + 1, ctx.max.note)
            }
      )
    )
    ctx.put('application', app)
    if (app.appliedAt) ctx.backdate?.('applicationApplied', app.id, spreadBack(ctx, i, n, 84, 11))
  }
  // Interview stages: every kind and status, past and upcoming; one vacancy with a long chain.
  const apps = ctx.ids('application')
  // `many`: 40+ upcoming and 40+ past («Співбесіди»).
  const nStages =
    countOf(ctx, 'nested', STAGE_KINDS.length * 2) * (ctx.scale.kind === 'many' ? 3 : 1)
  for (let i = 0; i < nStages; i++) {
    const day = cycle([-21, -7, -2, 0, 1, 4, 10], i)
    const status = day < 0 ? cycle(STAGE_STATUSES, i) : 'planned'
    const stage = await add(
      api.jobs.addStage({
        applicationId: i < nStages / 2 ? apps[0] : cycle(apps, i),
        kind: cycle(STAGE_KINDS, i),
        title: i % 3 ? '' : `Етап ${i + 1}`,
        at: ctx.at(day, 10 + (i % 7)),
        durationMin: 30 + (i % 4) * 30,
        status,
        location: i % 2 ? 'https://example.com/meet' : '',
        notes: status === 'done' || status === 'passed' ? 'Пройшло добре' : ''
      })
    )
    // The calendar event of a stage gets a default reminder: test data stays quiet.
    if (stage.eventId)
      await api.events.update({ id: stage.eventId, patch: { remindMinutes: null } })
  }
}

async function questions(ctx: SeedContext): Promise<void> {
  const { api, add } = ctx
  const n = countOf(ctx, 'list', QUESTION_CATEGORIES.length * 2)
  const topics = ['React', 'JS', 'CSS', 'Архітектура', 'Про себе', '']
  for (let i = 0; i < n; i++) {
    const q = await add(
      api.jobs.createQuestion({
        question: titleOf(ctx, i, `Питання: ${phrase(i)}?`),
        category: cycle(QUESTION_CATEGORIES, i),
        topic: cycle(topics, i),
        answer: textOf(ctx, i, ctx.max.article),
        difficulty: 1 + (i % 3),
        companyId: i % 4 === 0 ? (ctx.ids('company')[0] ?? null) : null
      })
    )
    ctx.put('question', q)
    // Practised: «Не згадав» / «Згадав» — the practice queue and the stats get a history.
    if (i % 3) await api.jobs.reviewQuestion({ id: q.id, grade: i % 3 === 1 ? 0 : 3 })
  }
  // Daily marks of the job sites over the last weeks (the habit strip), today not marked yet on some.
  const boards = await api.jobs.boards()
  const days = ctx.scale.kind === 'many' ? 40 : 10
  for (const [b, board] of boards.entries())
    for (let d = 1; d <= days; d++)
      if ((d + b) % 4 !== 0)
        await api.jobs.checkin({ boardId: board.id, day: dayKeyOf(ctx.at(-d, 12)), checked: true })
}

export const JOBS_STEPS: readonly SeedStep[] = [
  { label: 'Компанії', run: companies },
  { label: 'Вакансії, етапи, резюме', run: applications },
  { label: 'Питання й відмітки сайтів', run: questions }
]
