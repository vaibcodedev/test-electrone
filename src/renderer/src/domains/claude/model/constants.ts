import { claudeInputSchema, type ClaudeKind } from '@shared/domain/claude'
import { limitsOf } from '@/lib/form/limits'

export const LIMITS = limitsOf(claudeInputSchema)

/** Filter chips: the kinds in the plural. */
export const KIND_LABEL: Record<ClaudeKind, string> = {
  note: 'Нотатки',
  branch: 'Гілки',
  skill: 'Скіли',
  plugin: 'Плагіни',
  guide: 'Гайди',
  prompt: 'Промти'
}

/** What each kind is for — shown under the type picker so the choice is obvious. */
export const KIND_HINT: Record<ClaudeKind, string> = {
  note: 'Думка чи спостереження про роботу з ШІ.',
  branch: 'Гілка роботи: завдання, git-гілка чи сесія з ШІ — де зупинилися й що далі.',
  skill: 'Скіл Claude Code: що вміє, коли викликати, як встановити.',
  plugin: 'Плагін або MCP-сервер: навіщо потрібен і як підключити.',
  guide: 'Покрокова інструкція, яку варто повторити.',
  prompt: 'Промт, який можна скопіювати однією кнопкою; позначте, якщо він працює.'
}

export const NEW_TITLE: Record<ClaudeKind, string> = {
  note: 'Нова нотатка',
  branch: 'Нова гілка',
  skill: 'Новий скіл',
  plugin: 'Новий плагін',
  guide: 'Новий гайд',
  prompt: 'Новий промт'
}

/** The tile of a record without summary and text: said in words, not an empty hole. */
export const NO_TEXT = 'Тексту ще немає'
/** «Плитки / Список» of the page in the UI store. */
export const VIEW_KEY = 'claude'

/** «раз / рази / разів» after the copy counter. */
export const TIMES: [string, string, string] = ['раз', 'рази', 'разів']
