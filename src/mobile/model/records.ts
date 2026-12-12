/** Sections of records (checklists, templates, ideas, notes…) as entries, drawn like their cards in Vault. */
import {
  KIND_LABEL as BOOKMARK_KIND,
  STATUS_BADGE as BOOKMARK_TONE,
  STATUS_LABEL as BOOKMARK_STATUS
} from '@/domains/bookmarks/model/labels'
import { siteLabel } from '@/domains/bookmarks/model/site'
import {
  KIND_LABEL as WORD_KIND,
  STAGE_BADGE,
  STAGE_LABEL_ONE
} from '@/domains/english/model/labels'
import { PURPOSE_COLOR } from '@/domains/freelance/model/purpose-colors'
import { IDEA_STATUS_BADGE, IMPACT_LABEL } from '@/domains/ideas/model/labels'
import { DIFFICULTY_LABEL, LANG_LABEL, QUESTION_CATEGORY_LABEL } from '@/domains/jobs/model/labels'
import { STATUS_BADGE as LIBRARY_TONE } from '@/domains/libraries/model/constants'
import { PURPOSE_LABEL, SITUATION_LABEL } from '@shared/domain/freelance'
import { IDEA_STATUS_LABEL } from '@shared/domain/ideas'
import { LIBRARY_STATUS_LABEL } from '@shared/domain/libraries'
import type { SectionData } from '@shared/domain/phone'
import { fmtMinutes } from '@/lib/format/format'
import {
  code,
  entry,
  facts,
  labelOf,
  link,
  markdown,
  markOf,
  plain,
  preview,
  prose,
  webHref
} from './helpers'
import type { Entry, Group, Mark, TickTarget } from './types'

/** One record of a kind, as its badge names it («Промт», not the menu's «Промти»). */
const CLAUDE_KIND: Record<string, string> = {
  note: 'Нотатка',
  branch: 'Гілка',
  skill: 'Скіл',
  plugin: 'Плагін',
  guide: 'Гайд',
  prompt: 'Промт'
}

const one = (entries: Entry[]): Group[] => [{ id: 'all', title: '', entries }]

const outline = (text: string): Mark[] => (text ? [{ text, tone: 'outline' }] : [])

export type Checklist = SectionData<'checklists'>[number]

/**
 * A checklist as a card and a record. A run can be ticked (`tick`: its id; a run started on this phone — the id of
 * its entry), when every item has an id; `marks` — after the type badge («Чекає на Vault»).
 */
export const checklistEntry = (
  c: Checklist,
  extra: { key?: string; tick?: TickTarget; marks?: Mark[] } = {}
): Entry => {
  const progress = { done: c.done, total: c.total, states: c.items.map((i) => i.done) }
  const tickable = c.kind !== 'template' && c.items.every((i) => i.id)
  const tick = extra.tick ?? (tickable ? { run: c.id } : undefined)
  return entry({
    key: extra.key ?? c.id,
    title: c.title,
    hint: preview(c.description),
    marks: [...outline(c.kind === 'template' ? 'Шаблон' : 'Запуск'), ...(extra.marks ?? [])],
    tags: c.tags,
    progress: c.total > 0 ? progress : undefined,
    updatedAt: c.updatedAt,
    blocks: [
      ...markdown(c.description, c.kind === 'template' ? 'Опис' : 'Нотатки'),
      ...(c.total > 0 ? [{ type: 'progress' as const, progress }] : []),
      { type: 'checklist', items: c.items, tick },
      // A run's «Облік часу» in Vault: the time recorded on it (the phone's timer adds to it).
      ...facts(
        [{ label: 'Відпрацьовано', value: c.trackedMinutes ? fmtMinutes(c.trackedMinutes) : '' }],
        'Облік часу'
      )
    ]
  })
}

export function checklistGroups(data: SectionData<'checklists'>): Group[] {
  const of = (template: boolean, id: string, title: string): Group => ({
    id,
    title,
    entries: data.filter((c) => (c.kind === 'template') === template).map((c) => checklistEntry(c))
  })
  return [of(false, 'runs', 'Запуски'), of(true, 'templates', 'Шаблони')]
}

export const templateGroups = (data: SectionData<'templates'>): Group[] =>
  one(
    data.map((t) =>
      entry({
        key: t.id,
        title: t.title,
        hint: preview(t.versions[0]?.body ?? ''),
        marks: [
          {
            text: labelOf(PURPOSE_LABEL, t.purpose),
            tone: 'soft',
            dot: (PURPOSE_COLOR as Record<string, string | undefined>)[t.purpose]
          },
          ...(t.situation ? [markOf(SITUATION_LABEL, {}, t.situation)] : [])
        ],
        tags: t.tags,
        updatedAt: t.updatedAt,
        // In Vault's order: when to use it, the text (filled and copied here), the note to oneself.
        blocks: [
          ...prose(
            t.trigger,
            t.situation === 'small_talk' ? 'Фраза клієнта' : 'Коли використовувати'
          ),
          ...(t.versions.some((v) => v.body.trim())
            ? [{ type: 'template' as const, versions: t.versions }]
            : []),
          ...prose(t.note, 'Нотатка для себе')
        ]
      })
    )
  )

export const ideaGroups = (data: SectionData<'ideas'>): Group[] =>
  one(
    data.map((i) =>
      entry({
        key: i.id,
        title: i.title,
        hint: preview(i.body),
        marks: [markOf(IDEA_STATUS_LABEL, IDEA_STATUS_BADGE, i.status)],
        tags: i.tags,
        updatedAt: i.updatedAt,
        blocks: [
          ...markdown(i.body, 'Опис'),
          ...facts([
            { label: 'Важливість', value: i.impact > 0 ? (IMPACT_LABEL[i.impact] ?? '') : '' }
          ])
        ]
      })
    )
  )

export const noteGroups = (data: SectionData<'notes'>): Group[] =>
  one(
    data.map((n) =>
      entry({
        key: n.id,
        title: n.title,
        hint: preview(n.body),
        marks: outline(n.folder),
        tags: n.tags,
        updatedAt: n.updatedAt,
        blocks: markdown(n.body)
      })
    )
  )

export const claudeGroups = (data: SectionData<'claude'>): Group[] =>
  one(
    data.map((c) =>
      entry({
        key: c.id,
        title: c.title,
        hint: preview(c.summary || c.content),
        marks: [
          ...outline(labelOf(CLAUDE_KIND, c.kind)),
          ...(c.works ? [{ text: 'Працює', tone: 'success' as const }] : [])
        ],
        tags: c.tags,
        updatedAt: c.updatedAt,
        blocks: [
          ...prose(c.summary, 'Про що це'),
          ...markdown(c.content, c.kind === 'prompt' ? 'Текст промту' : 'Текст', true),
          ...facts([link('Посилання', c.url)])
        ]
      })
    )
  )

export const libraryGroups = (data: SectionData<'libraries'>): Group[] =>
  one(
    data.map((l) =>
      entry({
        key: l.id,
        title: l.name,
        hint: preview(l.purpose),
        marks: [markOf(LIBRARY_STATUS_LABEL, LIBRARY_TONE, l.status)],
        tags: l.tags,
        updatedAt: l.updatedAt,
        blocks: [
          ...prose(l.purpose, 'Для чого'),
          ...code(l.installCmd, 'Встановлення', 'bash'),
          ...facts([
            link('npm', l.npmUrl),
            link('GitHub', l.githubUrl),
            link('Документація', l.docsUrl)
          ]),
          ...markdown(l.notes, 'Нотатки')
        ]
      })
    )
  )

const stars = (n: number): string => '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n))

export const bookmarkGroups = (data: SectionData<'bookmarks'>): Group[] =>
  one(
    data.map((b) =>
      entry({
        key: b.id,
        title: b.title || b.siteName || b.url,
        hint: siteLabel(b.url),
        marks: [
          ...outline(labelOf(BOOKMARK_KIND, b.kind)),
          ...(b.reading ? [markOf(BOOKMARK_STATUS, BOOKMARK_TONE, b.status)] : [])
        ],
        tags: b.tags,
        site: { url: b.url, title: b.title },
        progress:
          b.reading && b.progress > 0
            ? { done: b.progress, total: 100, continuous: true, label: `Прочитано ${b.progress}%` }
            : undefined,
        updatedAt: b.updatedAt,
        blocks: [
          ...facts([
            { label: 'Посилання', value: b.url, href: webHref(b.url) },
            { label: 'Оцінка', value: b.rating > 0 ? `${stars(b.rating)} ${b.rating} з 5` : '' }
          ]),
          ...prose(b.description, 'Опис'),
          ...markdown(b.notes, 'Нотатки')
        ]
      })
    )
  )

export const wordGroups = (data: SectionData<'english'>): Group[] =>
  one(
    data.map((w) =>
      entry({
        key: w.id,
        title: w.term,
        hint: w.translation,
        // «Слово» is most of the dictionary: only the other kinds are named (docs/design-system.md §10).
        marks: [
          markOf(STAGE_LABEL_ONE, STAGE_BADGE, w.stage),
          ...(w.kind === 'word' ? [] : outline(labelOf(WORD_KIND, w.kind)))
        ],
        tags: w.tags,
        updatedAt: w.updatedAt,
        blocks: [
          ...facts([
            { label: 'Переклад', value: w.translation },
            { label: 'Транскрипція', value: w.transcription }
          ]),
          ...plain(w.example, 'Приклади'),
          ...plain(w.exampleTranslation, 'Переклад прикладів'),
          ...prose(w.context, 'Де трапилось'),
          ...prose(w.notes, 'Нотатки')
        ]
      })
    )
  )

export const questionGroups = (data: SectionData<'questions'>): Group[] =>
  one(
    data.map((q) =>
      entry({
        key: q.id,
        title: q.question,
        hint: [q.topic, labelOf(QUESTION_CATEGORY_LABEL, q.category)].filter(Boolean).join(' · '),
        tags: q.tags,
        updatedAt: q.updatedAt,
        blocks: [
          ...facts([
            { label: 'Категорія', value: labelOf(QUESTION_CATEGORY_LABEL, q.category) },
            { label: 'Тема', value: q.topic },
            { label: 'Мова відповіді', value: labelOf(LANG_LABEL, q.lang) },
            { label: 'Складність', value: DIFFICULTY_LABEL[q.difficulty] ?? '' }
          ]),
          ...markdown(q.answer, 'Моя найкраща відповідь')
        ]
      })
    )
  )
