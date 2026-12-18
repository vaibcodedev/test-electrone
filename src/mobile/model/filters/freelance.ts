/** Filter rows of «Фриланс» on the phone, as its pages in Vault have them (proposals, flags, portfolio). */
import { SEVERITY_LABEL } from '@/domains/freelance/model/labels'
import { PROPOSAL_STATUSES } from '@shared/domain/freelance'
import type { SectionData } from '@shared/domain/phone'
import { proposalStatusLabel } from '../freelance'
import { choices, countBy, markControls, matchesBase, valueOf } from './helpers'
import type { Control, SectionFilter } from './types'

const PLATFORM = 'platform'
const STATUS = 'status'
const SEVERITY = 'severity'

type Proposal = SectionData<'proposals'>['items'][number]
const proposalText = (p: Proposal): string[] => [p.jobTitle, p.clientName, p.niche, p.coverLetter]

/** «Платформа», the status chips, «Обране», «Мітка», the search. */
export const proposalsFilter: SectionFilter<'proposals'> = {
  search: () => 'Вакансія, клієнт, лист',
  controls: (data, state) => {
    const base = data.items.filter((p) => matchesBase(p, state, proposalText))
    const platform = valueOf(state, PLATFORM)
    const onPlatform = base.filter((p) => !platform || p.platformId === platform)
    const byPlatform = countBy(base, (p) => p.platformId)
    const platforms: Control[] =
      data.platforms.length > 1
        ? [
            {
              kind: 'pick',
              id: PLATFORM,
              allLabel: 'Усі платформи',
              resetLabel: 'Скинути платформу',
              value: platform,
              groups: [
                {
                  options: data.platforms.map((p) => ({
                    value: p.id,
                    label: p.name,
                    dot: p.color,
                    count: byPlatform.get(p.id) ?? 0
                  }))
                }
              ]
            }
          ]
        : []
    return [
      ...platforms,
      {
        kind: 'chips',
        id: STATUS,
        allLabel: 'Усі',
        value: valueOf(state, STATUS),
        options: choices(
          PROPOSAL_STATUSES,
          countBy(onPlatform, (p) => p.status),
          proposalStatusLabel
        )
      },
      ...markControls(data.items, state)
    ]
  },
  apply: (data, state) => {
    const platform = valueOf(state, PLATFORM)
    const status = valueOf(state, STATUS)
    return {
      ...data,
      items: data.items.filter(
        (p) =>
          (!platform || p.platformId === platform) &&
          (!status || p.status === status) &&
          matchesBase(p, state, proposalText)
      )
    }
  }
}

type Flag = SectionData<'redflags'>[number]
const flagText = (f: Flag): string[] => [f.title, f.signs, f.action]

export const redflagsFilter: SectionFilter<'redflags'> = {
  search: () => 'Пошук прапорців',
  controls: (data, state) => [
    {
      kind: 'chips',
      id: SEVERITY,
      allLabel: 'Усі',
      value: valueOf(state, SEVERITY),
      options: choices(
        ['3', '2', '1'],
        countBy(
          data.filter((f) => matchesBase(f, state, flagText)),
          (f) => String(f.severity)
        ),
        (v) => SEVERITY_LABEL[Number(v)] ?? v
      )
    },
    ...markControls(data, state)
  ],
  apply: (data, state) => {
    const severity = valueOf(state, SEVERITY)
    return data.filter(
      (f) => (!severity || String(f.severity) === severity) && matchesBase(f, state, flagText)
    )
  }
}

type Case = SectionData<'portfolio'>[number]
const caseText = (c: Case): string[] => [c.title, c.niche, c.client, c.stack]

export const portfolioFilter: SectionFilter<'portfolio'> = {
  search: () => 'Пошук кейсів',
  controls: (data, state) => markControls(data, state),
  apply: (data, state) => data.filter((c) => matchesBase(c, state, caseText))
}
