/**
 * «Вакансії» on the phone: the nearest interviews and test tasks on top, then the vacancies — active, closed — and the
 * stages that have passed. A vacancy opens with its stages; a stage with its vacancy.
 */
import {
  APP_STATUS_LABEL,
  appStatusVariant,
  CLOSED_APP_STATUSES,
  FORMAT_LABEL,
  salaryLabel,
  STAGE_KIND_LABEL,
  STAGE_KIND_SHORT,
  STAGE_STATUS_LABEL,
  STAGE_STATUS_VARIANT,
  stageDate,
  whenLabel
} from '@/domains/jobs/model/labels'
import { fmtDay, fmtMinutes } from '@/lib/format/format'
import type { ApplicationStatus, StageKind } from '@shared/domain/jobs'
import type { SectionData } from '@shared/domain/phone'
import { recordHref } from '../lib/route'
import { entry, facts, labelOf, link, markdown, markOf, preview } from './helpers'
import type { Entry, Fact, Group } from './types'

type Jobs = SectionData<'jobs'>
export type Application = Jobs['applications'][number]
type Stage = Jobs['stages'][number]

export const APPLICATION_PREFIX = 'a-'
export const STAGE_PREFIX = 's-'

/** Passed stages the list keeps (the newest). */
const PAST_MAX = 20

const dayStart = (ts: number): number => {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

const dateOf = (s: Stage): number | null => stageDate({ ...s, kind: s.kind as StageKind })

/** Planned and on today or later (by the deadline for a test task). */
export const upcoming = (s: Stage, now: number): boolean => {
  const at = dateOf(s)
  return s.status === 'planned' && at !== null && at >= dayStart(now)
}

const kindShort = (s: Stage): string => labelOf(STAGE_KIND_SHORT, s.kind)

const stageWhen = (s: Stage): string =>
  s.kind === 'test_task' && s.deadlineAt ? `до ${whenLabel(s.deadlineAt)}` : whenLabel(s.at)

function applicationEntry(a: Application, stages: Stage[], now: number): Entry {
  const next = stages.filter((s) => upcoming(s, now)).sort((x, y) => dateOf(x)! - dateOf(y)!)[0]
  const rows: Fact[] = stages.map((s) => ({
    label: `${labelOf(STAGE_KIND_LABEL, s.kind)} · ${stageWhen(s)}`,
    value: labelOf(STAGE_STATUS_LABEL, s.status),
    href: recordHref('jobs', `${STAGE_PREFIX}${s.id}`)
  }))
  return entry({
    key: `${APPLICATION_PREFIX}${a.id}`,
    title: a.title,
    hint: [a.company, a.appliedAt ? fmtDay(a.appliedAt) : ''].filter(Boolean).join(' · '),
    marks: [
      {
        text: labelOf(APP_STATUS_LABEL, a.status),
        tone: appStatusVariant(a.status as ApplicationStatus)
      },
      ...(next ? [{ text: `${kindShort(next)} ${stageWhen(next)}`, tone: 'info' as const }] : [])
    ],
    tags: a.tags,
    updatedAt: a.updatedAt,
    blocks: [
      ...facts([
        { label: 'Компанія', value: a.company },
        { label: 'Надіслано', value: a.appliedAt ? fmtDay(a.appliedAt) : '' },
        {
          label: 'Зарплата',
          value: salaryLabel(a.salaryMin, a.salaryMax, a.currency) ?? ''
        },
        { label: 'Формат', value: labelOf(FORMAT_LABEL, a.format) },
        { label: 'Локація', value: a.location },
        { label: 'Контакт', value: a.contact },
        link('Посилання', a.url),
        { label: 'Нагадати про себе', value: a.followUpAt ? fmtDay(a.followUpAt) : '' }
      ]),
      ...(rows.length ? [{ type: 'facts' as const, label: 'Етапи', rows }] : []),
      ...markdown(a.notes, 'Нотатки')
    ]
  })
}

function stageEntry(s: Stage, a: Application | undefined): Entry {
  return entry({
    key: `${STAGE_PREFIX}${s.id}`,
    title: a ? `${kindShort(s)}: ${a.title}` : kindShort(s),
    hint: [a?.company, stageWhen(s)].filter(Boolean).join(' · '),
    marks: [markOf(STAGE_STATUS_LABEL, STAGE_STATUS_VARIANT, s.status)],
    tags: [],
    updatedAt: s.updatedAt,
    blocks: [
      ...facts([
        {
          label: 'Вакансія',
          value: a ? a.title : '',
          href: a ? recordHref('jobs', `${APPLICATION_PREFIX}${a.id}`) : undefined
        },
        { label: 'Етап', value: s.title || labelOf(STAGE_KIND_LABEL, s.kind) },
        { label: 'Коли', value: s.at ? whenLabel(s.at) : '' },
        { label: 'Тривалість', value: s.kind === 'test_task' ? '' : fmtMinutes(s.durationMin) },
        { label: 'Здати до', value: s.deadlineAt ? whenLabel(s.deadlineAt) : '' },
        /^https?:\/\//i.test(s.location.trim())
          ? link('Де', s.location)
          : { label: 'Де', value: s.location },
        { label: 'Інтерв’юери', value: s.interviewers }
      ]),
      ...markdown(s.notes, 'Нотатки')
    ]
  })
}

/** The nearest stages, the active vacancies, the closed ones, the stages that have passed. */
export function jobsGroups(data: Jobs, now = Date.now()): Group[] {
  const apps = new Map(data.applications.map((a) => [a.id, a]))
  const stagesOf = new Map<string, Stage[]>()
  for (const s of data.stages)
    stagesOf.set(s.applicationId, [...(stagesOf.get(s.applicationId) ?? []), s])
  const dated = data.stages.filter((s) => apps.has(s.applicationId) && dateOf(s) !== null)
  const soon = dated.filter((s) => upcoming(s, now)).sort((x, y) => dateOf(x)! - dateOf(y)!)
  const past = dated
    .filter((s) => !upcoming(s, now))
    .sort((x, y) => dateOf(y)! - dateOf(x)!)
    .slice(0, PAST_MAX)
  const closed = (a: Application): boolean =>
    (CLOSED_APP_STATUSES as readonly string[]).includes(a.status)
  const app = (a: Application): Entry => applicationEntry(a, stagesOf.get(a.id) ?? [], now)
  return [
    {
      id: 'upcoming',
      title: 'Найближчі співбесіди',
      entries: soon.map((s) => stageEntry(s, apps.get(s.applicationId)))
    },
    {
      id: 'active',
      title: 'Активні',
      entries: data.applications.filter((a) => !closed(a)).map(app)
    },
    { id: 'closed', title: 'Закриті', entries: data.applications.filter(closed).map(app) },
    {
      id: 'past',
      title: 'Минулі етапи',
      entries: past.map((s) => stageEntry(s, apps.get(s.applicationId)))
    }
  ]
}

/** A vacancy's line in a form: «Frontend · Bloom». */
export const applicationLine = (a: Application): string =>
  [a.title, a.company].filter(Boolean).join(' · ') || preview(a.notes)
