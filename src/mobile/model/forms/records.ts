/** Forms of the record sections: ideas, notes, ШІ-база, libraries, bookmarks, words, questions, message templates. */
import { KIND_LABEL as BOOKMARK_KIND } from '@/domains/bookmarks/model/labels'
import { KIND_LABEL as WORD_KIND } from '@/domains/english/model/labels'
import { IMPACT_LABEL } from '@/domains/ideas/model/labels'
import { DIFFICULTY_LABEL, QUESTION_CATEGORY_LABEL } from '@/domains/jobs/model/labels'
import { BOOKMARK_KINDS } from '@shared/domain/bookmarks'
import { CLAUDE_KIND_LABEL } from '@shared/domain/claude'
import { WORD_KINDS } from '@shared/domain/english'
import { SITUATION_LABEL } from '@shared/domain/freelance'
import { IDEA_STATUS_LABEL } from '@shared/domain/ideas'
import { LIBRARY_STATUS_LABEL } from '@shared/domain/libraries'
import { optionsOf } from './options'
import type { FormSpec } from './types'

const QUESTION_LANG = { uk: 'Українська', en: 'Англійська', ru: 'Російська' }

export const idea: FormSpec = {
  op: 'idea.create',
  title: 'Нова ідея',
  submit: 'Додати ідею',
  initial: () => ({ title: '', body: '', status: 'inbox', impact: '0' }),
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    { name: 'body', label: 'Опис', kind: 'area' },
    {
      name: 'status',
      label: 'Статус',
      kind: 'choice',
      options: optionsOf(IDEA_STATUS_LABEL),
      folded: true
    },
    {
      name: 'impact',
      label: 'Важливість',
      kind: 'choice',
      options: IMPACT_LABEL.map((label, i) => ({ value: String(i), label })),
      numeric: true,
      folded: true
    }
  ]
}

export const note: FormSpec = {
  op: 'note.create',
  title: 'Нова нотатка',
  submit: 'Додати нотатку',
  initial: () => ({ title: '', body: '', folder: '' }),
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    { name: 'body', label: 'Текст', kind: 'area' },
    { name: 'folder', label: 'Тека', kind: 'text', folded: true }
  ]
}

export const claude: FormSpec = {
  op: 'claude.create',
  title: 'Новий запис у ШІ-базі',
  submit: 'Додати запис',
  initial: () => ({ kind: 'note', title: '', summary: '', content: '', url: '', works: false }),
  fields: () => [
    { name: 'kind', label: 'Тип', kind: 'choice', options: optionsOf(CLAUDE_KIND_LABEL) },
    { name: 'title', label: 'Назва', kind: 'text' },
    {
      name: 'content',
      label: 'Текст',
      kind: 'area',
      placeholder: 'Сам промт, відповідь чи нотатка — Markdown теж можна',
      hint: 'Для промту — сам промт, для решти — вміст запису'
    },
    {
      name: 'summary',
      label: 'Про що це',
      kind: 'area',
      placeholder: 'Одним реченням: про що це й коли знадобиться',
      folded: true
    },
    { name: 'url', label: 'Посилання', kind: 'text', type: 'url', folded: true },
    {
      name: 'works',
      label: 'Працює',
      kind: 'switch',
      hint: 'Перевірено на практиці: промт чи порада справді дає результат.',
      folded: true
    }
  ]
}

export const library: FormSpec = {
  op: 'library.create',
  title: 'Нова бібліотека',
  submit: 'Додати бібліотеку',
  initial: () => ({
    name: '',
    purpose: '',
    status: 'want',
    installCmd: '',
    npmUrl: '',
    githubUrl: '',
    docsUrl: '',
    notes: ''
  }),
  fields: () => [
    { name: 'name', label: 'Назва', kind: 'text', capitalize: 'none', lang: 'en' },
    { name: 'purpose', label: 'Для чого', kind: 'area' },
    {
      name: 'status',
      label: 'Статус',
      kind: 'choice',
      options: optionsOf(LIBRARY_STATUS_LABEL),
      folded: true
    },
    {
      name: 'installCmd',
      label: 'Команда встановлення',
      kind: 'text',
      capitalize: 'none',
      lang: 'en',
      placeholder: 'npm i …',
      folded: true
    },
    { name: 'npmUrl', label: 'npm', kind: 'text', type: 'url', folded: true },
    { name: 'githubUrl', label: 'GitHub', kind: 'text', type: 'url', folded: true },
    { name: 'docsUrl', label: 'Документація', kind: 'text', type: 'url', folded: true },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ]
}

export const bookmark: FormSpec = {
  op: 'bookmark.create',
  title: 'Нова закладка',
  submit: 'Додати закладку',
  initial: () => ({ url: '', title: '', kind: null, notes: '' }),
  fields: () => [
    {
      name: 'url',
      label: 'Посилання',
      kind: 'text',
      type: 'url',
      placeholder: 'https://…',
      required: () => true
    },
    {
      name: 'title',
      label: 'Назва',
      kind: 'text',
      hint: 'Порожньо — Vault візьме назву сторінки.',
      folded: true
    },
    {
      name: 'kind',
      label: 'Вид',
      kind: 'choice',
      options: BOOKMARK_KINDS.map((k) => ({ value: k, label: BOOKMARK_KIND[k] })),
      none: 'Визначить Vault',
      folded: true
    },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ]
}

export const word: FormSpec = {
  op: 'word.create',
  title: 'Нове слово',
  submit: 'Додати слово',
  initial: () => ({
    term: '',
    translation: '',
    kind: 'word',
    transcription: '',
    example: '',
    exampleTranslation: '',
    context: '',
    notes: ''
  }),
  fields: () => [
    { name: 'term', label: 'Слово або фраза', kind: 'text', capitalize: 'none', lang: 'en' },
    { name: 'translation', label: 'Переклад', kind: 'text' },
    {
      name: 'kind',
      label: 'Вид',
      kind: 'choice',
      options: WORD_KINDS.map((k) => ({ value: k, label: WORD_KIND[k] })),
      segment: true,
      folded: true
    },
    {
      name: 'transcription',
      label: 'Транскрипція',
      kind: 'text',
      capitalize: 'none',
      folded: true
    },
    { name: 'example', label: 'Приклад', kind: 'area', lang: 'en', folded: true },
    { name: 'exampleTranslation', label: 'Переклад прикладу', kind: 'area', folded: true },
    {
      name: 'context',
      label: 'Де трапилось',
      kind: 'text',
      placeholder: 'Книга, серіал, робочий лист…',
      folded: true
    },
    { name: 'notes', label: 'Нотатки', kind: 'area', folded: true }
  ]
}

export const question: FormSpec = {
  op: 'question.create',
  title: 'Нове питання',
  submit: 'Додати питання',
  initial: () => ({
    question: '',
    answer: '',
    category: 'technical',
    topic: '',
    lang: 'uk',
    difficulty: '2'
  }),
  fields: () => [
    { name: 'question', label: 'Питання', kind: 'area' },
    { name: 'answer', label: 'Відповідь', kind: 'area', folded: true },
    {
      name: 'category',
      label: 'Категорія',
      kind: 'choice',
      options: optionsOf(QUESTION_CATEGORY_LABEL),
      folded: true
    },
    {
      name: 'topic',
      label: 'Тема',
      kind: 'text',
      placeholder: 'React, SQL, про себе…',
      folded: true
    },
    {
      name: 'lang',
      label: 'Мова',
      kind: 'choice',
      options: optionsOf(QUESTION_LANG),
      segment: true,
      folded: true
    },
    {
      name: 'difficulty',
      label: 'Складність',
      kind: 'choice',
      options: optionsOf(DIFFICULTY_LABEL),
      numeric: true,
      segment: true,
      folded: true
    }
  ]
}

export const template: FormSpec = {
  op: 'template.create',
  title: 'Новий шаблон',
  submit: 'Додати шаблон',
  initial: () => ({ title: '', situation: 'proposal', trigger: '', body: '', note: '' }),
  fields: () => [
    { name: 'title', label: 'Назва', kind: 'text' },
    { name: 'body', label: 'Текст', kind: 'area' },
    {
      name: 'situation',
      label: 'Ситуація',
      kind: 'choice',
      options: optionsOf(SITUATION_LABEL),
      folded: true
    },
    { name: 'trigger', label: 'Коли використовувати', kind: 'area', folded: true },
    { name: 'note', label: 'Нотатка', kind: 'area', folded: true }
  ]
}
