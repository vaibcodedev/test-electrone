/** Filter rows of the record sections, as their pages in Vault have them (ideas-page, notes-page, claude-page…). */
import { KIND_LABEL as CLAUDE_KIND_LABEL } from '@/domains/claude/model/constants'
import { IDEA_STATUS_LABEL } from '@/domains/ideas/model/labels'
import { NO_FOLDER } from '@/domains/notes/model/constants'
import { CLAUDE_KINDS } from '@shared/domain/claude'
import { IDEA_STATUSES } from '@shared/domain/ideas'
import { LIBRARY_STATUS_LABEL, LIBRARY_STATUSES } from '@shared/domain/libraries'
import type { SectionData } from '@shared/domain/phone'
import { naturalCompare } from '@shared/natural-sort'
import { choices, countBy, markControls, matchesBase, valueOf } from './helpers'
import type { Choice, Control, FilterState, SectionFilter } from './types'

const STATUS = 'status'
const TAB = 'tab'
const FOLDER = 'folder'
const KIND = 'kind'

/** «Усі» + one chip per value that has records under the search, «Обране» and the tag. */
function valueChips<T>(
  id: string,
  allLabel: string,
  values: readonly string[],
  label: (v: string) => string,
  base: readonly T[],
  state: FilterState,
  key: (r: T) => string
): Control {
  return {
    kind: 'chips',
    id,
    allLabel,
    value: valueOf(state, id),
    options: choices(values, countBy(base, key), label)
  }
}

const labelIn =
  (map: object) =>
  (v: string): string =>
    (map as Record<string, string | undefined>)[v] ?? v

/** Чек-листи: «Шаблони / Прогони» (Шаблони first), then «Обране», «Мітка» and the search. */
type Checklist = SectionData<'checklists'>[number]
const tabOf = (state: FilterState): 'template' | 'run' =>
  valueOf(state, TAB) === 'run' ? 'run' : 'template'
const checklistText = (c: Checklist): string[] => [c.title, c.description]

export const checklistsFilter: SectionFilter<'checklists'> = {
  search: () => 'Пошук чек-листів',
  controls: (data, state) => {
    const counts = countBy(data, (c) => (c.kind === 'template' ? 'template' : 'run'))
    return [
      {
        kind: 'segment',
        id: TAB,
        value: tabOf(state),
        options: [
          { value: 'template', label: 'Шаблони', count: counts.get('template') ?? 0 },
          { value: 'run', label: 'Прогони', count: counts.get('run') ?? 0 }
        ]
      },
      ...markControls(data, state)
    ]
  },
  apply: (data, state) =>
    data.filter(
      (c) =>
        (c.kind === 'template') === (tabOf(state) === 'template') &&
        matchesBase(c, state, checklistText)
    ),
  // One tab is one list: no «Прогони» / «Шаблони» headings over it.
  shape: (view) => ({ ...view, groups: view.groups.map((g) => ({ ...g, title: '' })) })
}

type Idea = SectionData<'ideas'>[number]
const ideaText = (i: Idea): string[] => [i.title, i.body]

export const ideasFilter: SectionFilter<'ideas'> = {
  search: () => 'Пошук ідей',
  controls: (data, state) => [
    valueChips(
      STATUS,
      'Усі',
      IDEA_STATUSES,
      labelIn(IDEA_STATUS_LABEL),
      data.filter((i) => matchesBase(i, state, ideaText)),
      state,
      (i) => i.status
    ),
    ...markControls(data, state)
  ],
  apply: (data, state) => {
    const status = valueOf(state, STATUS)
    return data.filter((i) => (!status || i.status === status) && matchesBase(i, state, ideaText))
  }
}

type Note = SectionData<'notes'>[number]
const noteText = (n: Note): string[] => [n.title, n.body]

/** Named folders in natural order, the chosen one even when it is empty now, «Без теки» when there are others. */
function folderOptions(base: readonly Note[], folder: string | undefined): Choice[] {
  const counts = countBy(base, (n) => n.folder)
  const unfiled = counts.get('') ?? 0
  counts.delete('')
  const named = [...counts.keys()].sort(naturalCompare)
  return [
    ...named.map((f) => ({ value: f, label: f, count: counts.get(f) })),
    ...(folder && folder !== NO_FOLDER && !counts.has(folder)
      ? [{ value: folder, label: folder, count: 0 }]
      : []),
    ...((named.length && unfiled) || folder === NO_FOLDER
      ? [{ value: NO_FOLDER, label: 'Без теки', count: unfiled }]
      : [])
  ]
}

export const notesFilter: SectionFilter<'notes'> = {
  search: () => 'Шукати в нотатках',
  controls: (data, state) => {
    const folder = valueOf(state, FOLDER)
    const options = folderOptions(
      data.filter((n) => matchesBase(n, state, noteText)),
      folder
    )
    return [
      ...(options.length
        ? [
            {
              kind: 'pick' as const,
              id: FOLDER,
              allLabel: 'Усі теки',
              resetLabel: 'Скинути теку',
              find: 'Знайти теку…',
              value: folder,
              groups: [{ options }]
            }
          ]
        : []),
      ...markControls(data, state)
    ]
  },
  apply: (data, state) => {
    const folder = valueOf(state, FOLDER)
    const want = folder === NO_FOLDER ? '' : folder
    return data.filter(
      (n) => (want === undefined || n.folder === want) && matchesBase(n, state, noteText)
    )
  }
}

type Claude = SectionData<'claude'>[number]
const claudeText = (c: Claude): string[] => [c.title, c.summary, c.content]

export const claudeFilter: SectionFilter<'claude'> = {
  search: () => 'Шукати в ШІ-базі',
  controls: (data, state) => [
    valueChips(
      KIND,
      'Усе',
      CLAUDE_KINDS,
      labelIn(CLAUDE_KIND_LABEL),
      data.filter((c) => matchesBase(c, state, claudeText)),
      state,
      (c) => c.kind
    ),
    ...markControls(data, state)
  ],
  apply: (data, state) => {
    const kind = valueOf(state, KIND)
    return data.filter((c) => (!kind || c.kind === kind) && matchesBase(c, state, claudeText))
  }
}

type Library = SectionData<'libraries'>[number]
const libraryText = (l: Library): string[] => [l.name, l.purpose, l.notes]

export const librariesFilter: SectionFilter<'libraries'> = {
  search: () => 'Назва або призначення',
  controls: (data, state) => [
    valueChips(
      STATUS,
      'Усі',
      LIBRARY_STATUSES,
      labelIn(LIBRARY_STATUS_LABEL),
      data.filter((l) => matchesBase(l, state, libraryText)),
      state,
      (l) => l.status
    ),
    ...markControls(data, state)
  ],
  apply: (data, state) => {
    const status = valueOf(state, STATUS)
    return data.filter(
      (l) => (!status || l.status === status) && matchesBase(l, state, libraryText)
    )
  }
}
