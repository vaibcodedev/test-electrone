/** Filter rows of Закладки, Англійська and До співбесід, as their pages in Vault have them. */
import { KIND_LABEL as BOOKMARK_KIND, STATUS_LABEL } from '@/domains/bookmarks/model/labels'
import { SORT_LABEL } from '@/domains/bookmarks/model/view'
import { KIND_LABEL as WORD_KIND, STAGE_COLOR, STAGE_LABEL } from '@/domains/english/model/labels'
import { QUESTION_CATEGORY_LABEL, QUESTION_GROUP_LABEL } from '@/domains/jobs/model/labels'
import { BOOKMARK_KINDS, BOOKMARK_STATUSES } from '@shared/domain/bookmarks'
import { WORD_KINDS, WORD_STAGES } from '@shared/domain/english'
import { NON_TECH_CATEGORIES } from '@shared/domain/jobs'
import type { SectionData } from '@shared/domain/phone'
import { naturalCompare } from '@shared/natural-sort'
import { choices, countBy, markControls, matchesBase, valueOf } from './helpers'
import type { Control, SectionFilter } from './types'

const label =
  (map: object) =>
  (v: string): string =>
    (map as Record<string, string | undefined>)[v] ?? v

/* ───────── Закладки ───────── */

type Bookmark = SectionData<'bookmarks'>[number]
const READING = 'reading'
const KIND = 'kind'
const SORT = 'sort'
const bookmarkText = (b: Bookmark): (string | null)[] => [
  b.title,
  b.url,
  b.notes,
  b.description,
  b.siteName
]

const readingFits = (b: Bookmark, reading: string | undefined): boolean =>
  !reading || (b.reading && (reading === READING || b.status === reading))

/** The page's order: «Обране» first (the snapshot's order is «Нові»), then by the chosen key. */
function ordered(items: Bookmark[], sort: string | undefined): Bookmark[] {
  const fav = (b: Bookmark): number => (b.favorite ? 0 : 1)
  if (sort === 'title') {
    const key = (b: Bookmark): string => b.title.toLocaleLowerCase('uk')
    return [...items].sort(
      (a, b) => fav(a) - fav(b) || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0)
    )
  }
  if (sort === 'opened')
    return [...items].sort(
      (a, b) =>
        fav(a) - fav(b) ||
        (a.openedAt ? 0 : 1) - (b.openedAt ? 0 : 1) ||
        (b.openedAt ?? 0) - (a.openedAt ?? 0)
    )
  return items
}

export const bookmarksFilter: SectionFilter<'bookmarks'> = {
  search: () => 'Назва, сайт, опис, нотатки',
  controls: (data, state) => {
    const kind = valueOf(state, KIND)
    const sort = valueOf(state, SORT) ?? 'new'
    const base = data.filter((b) => matchesBase(b, state, bookmarkText))
    const inKind = base.filter((b) => !kind || b.kind === kind)
    const reading = inKind.filter((b) => b.reading)
    const kinds = countBy(base, (b) => b.kind)
    const sorts = (['new', 'title', 'opened'] as const).filter(
      (s) => s !== 'opened' || sort === s || data.some((b) => b.openedAt !== undefined)
    )
    return [
      {
        kind: 'chips',
        id: READING,
        label: 'Читання',
        allLabel: 'Усі',
        value: valueOf(state, READING),
        options: [
          { value: READING, label: 'У читанні', count: reading.length },
          ...choices(
            BOOKMARK_STATUSES,
            countBy(reading, (b) => b.status),
            label(STATUS_LABEL)
          )
        ]
      },
      ...(kinds.size > 1 || kind
        ? [
            {
              kind: 'pick' as const,
              id: KIND,
              allLabel: 'Усі типи',
              value: kind,
              groups: [{ options: choices(BOOKMARK_KINDS, kinds, label(BOOKMARK_KIND)) }]
            }
          ]
        : []),
      ...markControls(data, state),
      {
        kind: 'pick',
        id: SORT,
        icon: 'sort',
        value: sort,
        groups: [{ options: sorts.map((s) => ({ value: s, label: SORT_LABEL[s] })) }]
      }
    ]
  },
  apply: (data, state) => {
    const kind = valueOf(state, KIND)
    const reading = valueOf(state, READING)
    return ordered(
      data.filter(
        (b) =>
          (!kind || b.kind === kind) &&
          readingFits(b, reading) &&
          matchesBase(b, state, bookmarkText)
      ),
      valueOf(state, SORT)
    )
  }
}

/* ───────── Англійська ───────── */

type Word = SectionData<'english'>[number]
const STAGE = 'stage'
const wordText = (w: Word): string[] => [w.term, w.translation, w.example, w.context]

export const englishFilter: SectionFilter<'english'> = {
  search: () => 'Слово, переклад, приклад',
  controls: (data, state) => {
    const stages = countBy(data, (w) => w.stage)
    return [
      {
        kind: 'pick',
        id: STAGE,
        allLabel: 'Усі стадії',
        resetLabel: 'Скинути стадію',
        find: 'Знайти стадію…',
        value: valueOf(state, STAGE),
        groups: [
          {
            options: WORD_STAGES.map((s) => ({
              value: s,
              label: STAGE_LABEL[s],
              count: stages.get(s) ?? 0,
              dot: STAGE_COLOR[s]
            }))
          }
        ]
      },
      // Grammar rules apart from the words, as the page's «Тип» list has them.
      {
        kind: 'pick',
        id: KIND,
        allLabel: 'Усі типи',
        value: valueOf(state, KIND),
        groups: [
          { options: WORD_KINDS.map((k) => ({ value: k, label: WORD_KIND[k] })) },
          { options: [{ value: 'rule', label: 'Граматика' }] }
        ]
      },
      ...markControls(data, state)
    ]
  },
  apply: (data, state) => {
    const stage = valueOf(state, STAGE)
    const kind = valueOf(state, KIND)
    return data.filter(
      (w) =>
        (!stage || w.stage === stage) &&
        (!kind || w.kind === kind) &&
        matchesBase(w, state, wordText)
    )
  }
}

/* ───────── До співбесід ───────── */

type Question = SectionData<'questions'>[number]
const GROUP = 'group'
const CATEGORY = 'category'
const TOPIC = 'topic'
const questionText = (q: Question): string[] => [q.question, q.answer, q.topic]
const groupOf = (category: string): string =>
  category === 'technical' ? 'technical' : 'nontechnical'

export const questionsFilter: SectionFilter<'questions'> = {
  search: () => 'Питання або відповідь',
  controls: (data, state) => {
    const group = valueOf(state, GROUP)
    const base = data.filter((q) => matchesBase(q, state, questionText))
    const topics = [...new Set(data.map((q) => q.topic).filter(Boolean))].sort(naturalCompare)
    const out: Control[] = [
      {
        kind: 'chips',
        id: GROUP,
        allLabel: 'Усі',
        value: group,
        options: choices(
          ['technical', 'nontechnical'],
          countBy(base, (q) => groupOf(q.category)),
          label(QUESTION_GROUP_LABEL)
        )
      }
    ]
    if (group === 'nontechnical')
      out.push({
        kind: 'chips',
        id: CATEGORY,
        tone: 'neutral',
        allLabel: 'Усі нетехнічні',
        value: valueOf(state, CATEGORY),
        options: choices(
          NON_TECH_CATEGORIES,
          countBy(base, (q) => q.category),
          label(QUESTION_CATEGORY_LABEL)
        )
      })
    if (topics.length)
      out.push({
        kind: 'pick',
        id: TOPIC,
        allLabel: 'Усі теми',
        resetLabel: 'Скинути тему',
        find: 'Знайти тему…',
        value: valueOf(state, TOPIC),
        groups: [{ options: topics.map((t) => ({ value: t, label: t })) }]
      })
    return [...out, ...markControls(data, state)]
  },
  apply: (data, state) => {
    const group = valueOf(state, GROUP)
    const category = valueOf(state, CATEGORY)
    const topic = valueOf(state, TOPIC)
    return data.filter(
      (q) =>
        (!group || groupOf(q.category) === group) &&
        (!category || q.category === category) &&
        (!topic || q.topic === topic) &&
        matchesBase(q, state, questionText)
    )
  },
  // A new group starts with all of its categories.
  set: (_data, state, id, value) => ({
    ...state,
    values: { ...state.values, [id]: value, ...(id === GROUP ? { [CATEGORY]: undefined } : {}) }
  })
}
