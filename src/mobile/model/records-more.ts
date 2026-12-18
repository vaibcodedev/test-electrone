/** The sections the phone got later as entries (Проблеми…), drawn like their cards and records in Vault. */
import { NO_SOLUTION, RESOLVED_FILTER_LABEL } from '@/domains/problems/model/constants'
import type { SectionData } from '@shared/domain/phone'
import { entry, facts, markdown, plain, preview } from './helpers'
import type { Group, Mark } from './types'

const one = (entries: Group['entries']): Group[] => [{ id: 'all', title: '', entries }]

const outline = (text: string): Mark[] => (text ? [{ text, tone: 'outline' }] : [])

/** «Вирішено» or «Шукаю рішення», as the toggle on the problem's page says it. */
export const problemMark = (resolved: boolean): Mark =>
  resolved
    ? { text: RESOLVED_FILTER_LABEL.resolved, tone: 'success' }
    : { text: RESOLVED_FILTER_LABEL.open, tone: 'warn' }

export const problemGroups = (data: SectionData<'problems'>): Group[] =>
  one(
    data.map((p) =>
      entry({
        key: p.id,
        title: p.title,
        hint: preview(p.solution) || NO_SOLUTION,
        marks: [problemMark(p.resolved), ...outline(p.context)],
        tags: p.tags,
        updatedAt: p.updatedAt,
        // In the page's order: where, the solution, then the folded «Чому так» and «Текст помилки».
        blocks: [
          ...facts([{ label: 'Де', value: p.context }]),
          ...markdown(p.solution, 'Рішення', true),
          ...markdown(p.cause, 'Чому так'),
          ...plain(p.errorText, 'Текст помилки')
        ]
      })
    )
  )
