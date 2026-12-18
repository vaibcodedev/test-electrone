/** Filter rows of the sections the phone got later, as their pages in Vault have them (problems-page…). */
import {
  RESOLVED_FILTER_LABEL,
  RESOLVED_FILTERS,
  type ResolvedFilter
} from '@/domains/problems/model/constants'
import {
  APPLICATION_STATUS_LABEL,
  APPLICATION_STATUSES,
  type ApplicationStatus
} from '@shared/domain/jobs'
import type { SectionData } from '@shared/domain/phone'
import { choices, countBy, markControls, matchesBase, tagControl, valueOf } from './helpers'
import type { Control, FilterState, SectionFilter } from './types'

const STATE = 'state'

type Problem = SectionData<'problems'>[number]
const problemText = (p: Problem): string[] => [p.title, p.solution, p.cause, p.errorText, p.context]
const stateOf = (p: Problem): ResolvedFilter => (p.resolved ? 'resolved' : 'open')

/** «Усі · Шукаю рішення · Вирішено», «Обране», «Мітка», the search. */
export const problemsFilter: SectionFilter<'problems'> = {
  search: () => 'Проблема або рішення',
  controls: (data, state) => [
    {
      kind: 'chips',
      id: STATE,
      allLabel: 'Усі',
      value: valueOf(state, STATE),
      options: choices(
        RESOLVED_FILTERS,
        countBy(
          data.filter((p) => matchesBase(p, state, problemText)),
          stateOf
        ),
        (v) => RESOLVED_FILTER_LABEL[v as ResolvedFilter]
      )
    },
    ...markControls(data, state)
  ],
  apply: (data, state) => {
    const want = valueOf(state, STATE)
    return data.filter((p) => (!want || stateOf(p) === want) && matchesBase(p, state, problemText))
  }
}

const BOARD = 'board'

type Card = SectionData<'boards'>['cards'][number]
const cardText = (c: Card): string[] => [c.title, c.description]

/** «Дошка» (one board at a time, as the board page), «Мітка», the search over the cards. */
export const boardsFilter: SectionFilter<'boards'> = {
  search: () => 'Пошук карток',
  controls: (data, state) => {
    const counts = countBy(
      data.cards.filter((c) => matchesBase(c, state, cardText)),
      (c) => c.boardId
    )
    const boards: Control[] =
      data.boards.length > 1
        ? [
            {
              kind: 'pick',
              id: BOARD,
              allLabel: 'Усі дошки',
              resetLabel: 'Скинути дошку',
              find: 'Знайти дошку…',
              value: valueOf(state, BOARD),
              groups: [
                {
                  options: data.boards.map((b) => ({
                    value: b.id,
                    label: b.title,
                    count: counts.get(b.id) ?? 0
                  }))
                }
              ]
            }
          ]
        : []
    return [...boards, ...tagControl(data.cards, state)]
  },
  apply: (data, state) => {
    const board = valueOf(state, BOARD)
    return {
      ...data,
      cards: data.cards.filter(
        (c) => (!board || c.boardId === board) && matchesBase(c, state, cardText)
      )
    }
  },
  // One board: its columns by their own names.
  shape: (view, state, data) => {
    if (!valueOf(state, BOARD)) return view
    const titles = new Map(data.columns.map((c) => [c.id, c.title]))
    return {
      ...view,
      groups: view.groups.map((g) => ({ ...g, title: titles.get(g.id.split(':')[1]) ?? g.title }))
    }
  }
}

const TAB = 'tab'

type Application = SectionData<'jobs'>['applications'][number]
const applicationText = (a: Application): string[] => [a.title, a.company, a.notes, a.contact]
const jobsTab = (state: FilterState): 'applications' | 'interviews' =>
  valueOf(state, TAB) === 'interviews' ? 'interviews' : 'applications'

/**
 * «Вакансії / Співбесіди» (the two pages of Vault), then on vacancies the status chips, «Обране», «Мітка» and the
 * search. The nearest interviews stay over the vacancies.
 */
export const jobsFilter: SectionFilter<'jobs'> = {
  search: () => 'Посада, компанія, нотатки',
  controls: (data, state) => {
    const base = data.applications.filter((a) => matchesBase(a, state, applicationText))
    const tab: Control = {
      kind: 'segment',
      id: TAB,
      value: jobsTab(state),
      options: [
        { value: 'applications', label: 'Вакансії' },
        { value: 'interviews', label: 'Співбесіди' }
      ]
    }
    if (jobsTab(state) === 'interviews') return [tab]
    return [
      tab,
      {
        kind: 'chips',
        id: STATE,
        allLabel: 'Усі',
        value: valueOf(state, STATE),
        options: choices(
          APPLICATION_STATUSES,
          countBy(base, (a) => a.status),
          (v) => APPLICATION_STATUS_LABEL[v as ApplicationStatus]
        )
      },
      ...markControls(data.applications, state)
    ]
  },
  apply: (data, state) => {
    const status = jobsTab(state) === 'applications' ? valueOf(state, STATE) : undefined
    return {
      ...data,
      applications: data.applications.filter(
        (a) => (!status || a.status === status) && matchesBase(a, state, applicationText)
      )
    }
  },
  shape: (view, state) => {
    const titles: Record<string, string> =
      jobsTab(state) === 'interviews'
        ? { upcoming: 'Найближчі', past: 'Минулі' }
        : { upcoming: 'Найближчі співбесіди', active: 'Активні', closed: 'Закриті' }
    return {
      ...view,
      groups: view.groups.filter((g) => g.id in titles).map((g) => ({ ...g, title: titles[g.id] }))
    }
  }
}
