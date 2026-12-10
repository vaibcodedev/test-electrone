/** Sections of records (checklists, templates, ideas, notes…) as entries. */
import {
  KIND_LABEL as BOOKMARK_KIND,
  STATUS_LABEL as BOOKMARK_STATUS
} from '@/domains/bookmarks/model/labels'
import { KIND_LABEL as CLAUDE_KIND } from '@/domains/claude/model/constants'
import { KIND_LABEL as WORD_KIND, STAGE_LABEL_ONE } from '@/domains/english/model/labels'
import { DIFFICULTY_LABEL, LANG_LABEL, QUESTION_CATEGORY_LABEL } from '@/domains/jobs/model/labels'
import { PURPOSE_LABEL, SITUATION_LABEL } from '@shared/domain/freelance'
import { IDEA_STATUS_LABEL } from '@shared/domain/ideas'
import { LIBRARY_STATUS_LABEL } from '@shared/domain/libraries'
import type { SectionData } from '@shared/domain/phone'
import { code, entry, facts, labelOf, link, markdown, webHref } from './helpers'
import type { Entry, Group } from './types'

const one = (entries: Entry[]): Group[] => [{ id: 'all', title: '', entries }]

export function checklistGroups(data: SectionData<'checklists'>): Group[] {
  const of = (template: boolean, id: string, title: string): Group => ({
    id,
    title,
    entries: data
      .filter((c) => (c.kind === 'template') === template)
      .map((c) =>
        entry({
          key: c.id,
          title: c.title,
          hint: c.description,
          aside: `${c.done}/${c.total}`,
          tags: c.tags,
          blocks: [...markdown(c.description), { type: 'checklist', items: c.items }]
        })
      )
  })
  return [of(false, 'runs', 'У роботі'), of(true, 'templates', 'Шаблони чек-листів')]
}

export const templateGroups = (data: SectionData<'templates'>): Group[] =>
  one(
    data.map((t) =>
      entry({
        key: t.id,
        title: t.title,
        hint: labelOf(SITUATION_LABEL, t.situation),
        tags: t.tags,
        blocks: [
          ...t.versions.flatMap((v, i) =>
            code(v.body, t.versions.length > 1 ? v.name || `Варіант ${i + 1}` : 'Текст')
          ),
          ...facts([
            { label: 'Ситуація', value: labelOf(SITUATION_LABEL, t.situation) },
            { label: 'Для кого', value: labelOf(PURPOSE_LABEL, t.purpose) },
            { label: 'Коли надсилати', value: t.trigger }
          ]),
          ...markdown(t.note, 'Нотатка')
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
        hint: labelOf(IDEA_STATUS_LABEL, i.status),
        tags: i.tags,
        blocks: [
          ...facts([{ label: 'Статус', value: labelOf(IDEA_STATUS_LABEL, i.status) }]),
          ...markdown(i.body)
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
        hint: n.folder || n.body.slice(0, 120),
        tags: n.tags,
        blocks: [...facts([{ label: 'Папка', value: n.folder }]), ...markdown(n.body)]
      })
    )
  )

export const claudeGroups = (data: SectionData<'claude'>): Group[] =>
  one(
    data.map((c) =>
      entry({
        key: c.id,
        title: c.title,
        hint: c.summary,
        aside: labelOf(CLAUDE_KIND, c.kind),
        tags: c.tags,
        blocks: [
          ...facts([link('Посилання', c.url)]),
          ...markdown(c.summary, 'Коротко'),
          ...markdown(c.content, 'Вміст', true)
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
        hint: l.purpose,
        aside: labelOf(LIBRARY_STATUS_LABEL, l.status),
        tags: l.tags,
        blocks: [
          ...markdown(l.purpose, 'Для чого'),
          ...code(l.installCmd, 'Встановлення'),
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

export const bookmarkGroups = (data: SectionData<'bookmarks'>): Group[] =>
  one(
    data.map((b) =>
      entry({
        key: b.id,
        title: b.title || b.url,
        hint: b.siteName ?? b.url,
        aside: labelOf(BOOKMARK_KIND, b.kind),
        tags: b.tags,
        blocks: [
          ...facts([
            { label: 'Посилання', value: b.url, href: webHref(b.url) },
            { label: 'Тип', value: labelOf(BOOKMARK_KIND, b.kind) },
            { label: 'Статус', value: b.reading ? labelOf(BOOKMARK_STATUS, b.status) : '' },
            { label: 'Прочитано', value: b.progress > 0 ? `${b.progress}%` : '' },
            { label: 'Оцінка', value: b.rating > 0 ? `${b.rating} з 5` : '' }
          ]),
          ...markdown(b.description, 'Опис'),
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
        tags: w.tags,
        blocks: [
          ...facts([
            { label: 'Переклад', value: w.translation },
            { label: 'Транскрипція', value: w.transcription },
            { label: 'Тип', value: labelOf(WORD_KIND, w.kind) },
            { label: 'Стадія', value: labelOf(STAGE_LABEL_ONE, w.stage) }
          ]),
          ...code(w.example, 'Приклади'),
          ...code(w.exampleTranslation, 'Переклад прикладів'),
          ...markdown(w.context, 'Контекст'),
          ...markdown(w.notes, 'Нотатки')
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
        hint: [labelOf(QUESTION_CATEGORY_LABEL, q.category), q.topic].filter(Boolean).join(' · '),
        tags: q.tags,
        blocks: [
          ...markdown(q.answer, 'Відповідь'),
          ...facts([
            { label: 'Категорія', value: labelOf(QUESTION_CATEGORY_LABEL, q.category) },
            { label: 'Тема', value: q.topic },
            { label: 'Складність', value: DIFFICULTY_LABEL[q.difficulty] ?? '' },
            { label: 'Мова', value: labelOf(LANG_LABEL, q.lang) }
          ])
        ]
      })
    )
  )
