/** AI_ACTIONS: one entry per action, and the edits of «Змінити». */

import { z } from 'zod'
import { MAX } from '../limits'
import { SNIPPET_LANGUAGES } from '../snippets'
import { TEMPLATE_SITUATIONS } from '../freelance'
import {
  aiActionSchema,
  type AiAction,
  type AiActionMeta,
  type AiActionType,
  type AiEditField,
  type AiEditInput
} from './schemas'

const f = (
  key: string,
  label: string,
  input: AiEditInput,
  extra: Partial<AiEditField> = {}
): AiEditField => ({ key, label, input, ...extra })

const TITLE = f('title', 'Назва', 'line', { required: true })

export const AI_ACTIONS: Record<AiActionType, AiActionMeta> = {
  create_idea: {
    entity: 'idea',
    fields: '{title, body: markdown}',
    edit: [TITLE, f('body', 'Текст', 'markdown')],
    titleKey: 'title'
  },
  create_note: {
    entity: 'note',
    fields: '{title, body: markdown, folder?}',
    edit: [TITLE, f('folder', 'Тека', 'line'), f('body', 'Текст', 'markdown')],
    titleKey: 'title'
  },
  create_snippet: {
    entity: 'snippet',
    fields: `{title, code, language: ${SNIPPET_LANGUAGES.join('|')}, description?}`,
    edit: [TITLE, f('description', 'Опис', 'text'), f('code', 'Код', 'code')],
    titleKey: 'title'
  },
  create_card: {
    entity: 'card',
    fields:
      '{title, description: markdown, board?: board title, column?: column title, checks?: [text]}',
    edit: [
      TITLE,
      f('description', 'Опис', 'markdown'),
      f('checks', 'Підзадачі', 'lines', { placeholder: 'Одна підзадача в рядку' })
    ],
    titleKey: 'title'
  },
  create_event: {
    entity: 'event',
    fields:
      '{title, start: "YYYY-MM-DDTHH:mm" (or "YYYY-MM-DD" = all day), end?, description?} — local time',
    edit: [
      TITLE,
      f('start', 'Коли', 'line', { required: true, placeholder: 'Напр.: 2026-11-26 10:00' }),
      f('description', 'Опис', 'text')
    ],
    titleKey: 'title'
  },
  create_checklist: {
    entity: 'checklist',
    fields:
      '{title, description?, sections: [{title, items: ["step" | {text, hint}]}]} — a reusable checklist template',
    edit: [TITLE, f('description', 'Опис', 'text')],
    titleKey: 'title'
  },
  create_bookmark: {
    entity: 'bookmark',
    fields: '{title, url, kind: article|video|course|docs|repo|other, notes?: markdown}',
    edit: [TITLE, f('url', 'Посилання', 'line'), f('notes', 'Нотатки', 'markdown')],
    titleKey: 'title'
  },
  create_word: {
    entity: 'word',
    fields:
      '{term: English, translation: Ukrainian, kind: word|phrase|idiom|term, transcription?, example?: English sentence, exampleTranslation?, notes?}',
    edit: [
      f('term', 'Слово або фраза', 'line', { required: true }),
      f('translation', 'Переклад', 'line'),
      f('example', 'Приклад', 'text'),
      f('exampleTranslation', 'Переклад прикладу', 'text')
    ],
    titleKey: 'term'
  },
  create_claude: {
    entity: 'claude',
    fields: '{kind: note|prompt|skill|guide|plugin|branch, title, summary?, content: markdown}',
    edit: [TITLE, f('summary', 'Про що це', 'text'), f('content', 'Текст', 'markdown')],
    titleKey: 'title'
  },
  create_problem: {
    entity: 'problem',
    fields:
      '{title: the problem, solution: markdown, cause?: markdown, errorText?, context?: stack or area}',
    edit: [
      TITLE,
      f('solution', 'Рішення', 'markdown'),
      f('cause', 'Чому так', 'markdown'),
      f('errorText', 'Текст помилки', 'code')
    ],
    titleKey: 'title'
  },
  create_library: {
    entity: 'library',
    fields:
      '{name: npm package, purpose, installCmd?, npmUrl?, githubUrl?, docsUrl?, notes?: markdown}',
    edit: [
      f('name', 'Пакет', 'line', { required: true }),
      f('purpose', 'Для чого', 'text'),
      f('installCmd', 'Встановлення', 'line'),
      f('notes', 'Нотатки', 'markdown')
    ],
    titleKey: 'name'
  },
  create_question: {
    entity: 'question',
    fields:
      '{question, answer: markdown, topic?, category: technical|behavioral|company|salary|other, lang: uk|en|ru, difficulty: 1-3}',
    edit: [
      f('question', 'Питання', 'text', { required: true }),
      f('topic', 'Тема', 'line'),
      f('answer', 'Відповідь', 'markdown')
    ],
    titleKey: 'question'
  },
  create_template: {
    entity: 'template',
    fields: `{title, situation: ${TEMPLATE_SITUATIONS.join('|')} or the person's own short situation in Ukrainian («Привітання HR»), purpose?: freelance|jobs|any (left out — from a built-in situation, «any» for an own one), body: text with {variables}, trigger?: when to use, note?}`,
    edit: [
      TITLE,
      f('trigger', 'Коли використовувати', 'text'),
      f('body', 'Текст', 'text', { placeholder: 'Hi {client}, …' }),
      f('note', 'Нотатка для себе', 'text')
    ],
    titleKey: 'title'
  },
  create_redflag: {
    entity: 'redflag',
    fields: '{title, signs: how to spot it, action: what to do, severity: 1-3}',
    edit: [TITLE, f('signs', 'Як розпізнати', 'text'), f('action', 'Що робити', 'text')],
    titleKey: 'title'
  },
  create_case: {
    entity: 'case',
    fields:
      '{title, client?, niche?, problem, whatDone, result, stack?, url?, textEn?: English text for the platform}',
    edit: [
      TITLE,
      f('problem', 'Завдання клієнта', 'text'),
      f('whatDone', 'Що зроблено', 'text'),
      f('result', 'Результат', 'text')
    ],
    titleKey: 'title'
  },
  create_component: {
    entity: 'component',
    fields: '{title, code: a React component, language: tsx|jsx|html, description?}',
    edit: [TITLE, f('description', 'Опис', 'text'), f('code', 'Код', 'code')],
    titleKey: 'title'
  },
  create_board: {
    entity: 'board',
    fields: '{title, description?, columns?: [column titles, the last one = done]}',
    edit: [
      TITLE,
      f('description', 'Опис', 'text'),
      f('columns', 'Колонки', 'lines', { placeholder: 'Одна колонка в рядку' })
    ],
    titleKey: 'title'
  },
  append_text: {
    entity: 'note',
    fields: '{text: markdown added at the end of the open record}',
    edit: [f('text', 'Текст', 'markdown', { required: true })],
    titleKey: 'text'
  },
  add_tags: {
    entity: 'note',
    fields: '{tags: [tag, tag]} — adds tags to the open record, keeps its own',
    edit: [f('tags', 'Мітки', 'list', { required: true, placeholder: 'Через кому' })],
    titleKey: 'tags'
  }
}

/** «Змінити»: the edited fields of one action, as the renderer sends them (main merges and re-checks). */
export const aiActionEditsSchema = z
  .record(
    z.string().max(40),
    // Transport caps only: withEdits checks every field again with the action's own schema.
    z.union([z.string().max(MAX.document), z.array(z.string().max(MAX.short)).max(300)])
  )
  .refine((r) => Object.keys(r).length <= 20)

export type AiActionEdits = z.infer<typeof aiActionEditsSchema>

/**
 * The action with the person's edits: only the fields «Змінити» offers for its type, checked by the action's own
 * schema (limits of the module). Throws a ZodError the rpc layer turns into Ukrainian.
 */
export function withEdits(action: AiAction, edits: AiActionEdits | undefined): AiAction {
  if (!edits) return action
  const allowed = new Set(AI_ACTIONS[action.type].edit.map((e) => e.key))
  const patch = Object.fromEntries(Object.entries(edits).filter(([k]) => allowed.has(k)))
  return aiActionSchema.parse({ ...action, ...patch, type: action.type })
}
