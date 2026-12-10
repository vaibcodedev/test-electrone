import type { AiAction } from '@shared/domain/ai-actions'
import type { AiStatus } from '@shared/domain/ai'
import type {
  AiActionPreview,
  AiActionProposal,
  AiChat,
  AiChatMessage
} from '@shared/domain/ai-chat'
import { DAY, T0 } from '@/lib/storybook/sample-data'

type Fields = [string, string][]

function proposal(
  id: string,
  action: AiAction,
  preview: Pick<AiActionPreview, 'label' | 'type' | 'title'> & { fields?: Fields },
  over: Partial<AiActionProposal> = {}
): AiActionProposal {
  return {
    id,
    action,
    preview: {
      ...preview,
      fields: (preview.fields ?? []).map(([label, value]) => ({ label, value })),
      target: null
    },
    status: 'proposed',
    problem: null,
    result: null,
    ...over
  }
}

export const IDEA_ACTION: AiAction = {
  type: 'create_idea',
  title: 'Темна тема для розширення',
  body: 'Підхоплювати тему системи й зберігати вибір у налаштуваннях.'
}
export const NOTE_ACTION: AiAction = {
  type: 'create_note',
  title: 'Підсумки тижня',
  body: '## Зроблено\n\n- Реліз бета-версії\n- Оновлено гайд',
  folder: 'Робота'
}
export const SNIPPET_ACTION: AiAction = {
  type: 'create_snippet',
  title: 'Debounce-хук',
  description: 'Затримує значення',
  code: 'export function useDebounced<T>(value: T, delay = 300): T {\n  return value\n}',
  language: 'typescript'
}
export const CARD_ACTION: AiAction = {
  type: 'create_card',
  title: 'Підготувати реліз',
  description: 'Зібрати збірку й перевірити оновлення.',
  board: 'Розробка',
  column: 'Беклог',
  checks: ['Підняти версію', 'Зібрати установник', 'Перевірити оновлення']
}
export const EVENT_ACTION: AiAction = {
  type: 'create_event',
  title: 'Дзвінок із клієнтом',
  description: 'Обговорити правки макетів.',
  start: '2026-11-26T10:00',
  end: '2026-11-26T10:30'
}
export const CHECKLIST_ACTION: AiAction = {
  type: 'create_checklist',
  title: 'Запуск лендингу',
  description: 'Що перевірити перед віддачею сайту',
  sections: [
    {
      title: 'Контент',
      items: ['Тексти вичитано', { text: 'Фавікон', hint: 'Перевірити og:image' }]
    },
    { title: 'Технічне', items: ['Lighthouse ≥ 90', 'Форма надсилає заявки'] }
  ]
}
export const APPEND_ACTION: AiAction = {
  type: 'append_text',
  text: 'Додатково: перевірити міграції.'
}
export const TAGS_ACTION: AiAction = { type: 'add_tags', tags: ['Фронтенд', 'Дизайн'] }

export const PROPOSALS: Record<
  'idea' | 'note' | 'card' | 'event' | 'checklist' | 'append',
  AiActionProposal
> = {
  idea: proposal('p1', IDEA_ACTION, {
    label: 'Створити ідею',
    type: 'idea',
    title: 'Темна тема для розширення',
    fields: [['Текст', 'Підхоплювати тему системи…']]
  }),
  note: proposal('p2', NOTE_ACTION, {
    label: 'Створити нотатку',
    type: 'note',
    title: 'Підсумки тижня',
    fields: [['Тека', 'Робота']]
  }),
  card: proposal('p3', CARD_ACTION, {
    label: 'Створити картку',
    type: 'card',
    title: 'Підготувати реліз',
    fields: [
      ['Дошка', 'Розробка'],
      ['Колонка', 'Беклог']
    ]
  }),
  event: proposal('p4', EVENT_ACTION, {
    label: 'Створити подію',
    type: 'event',
    title: 'Дзвінок із клієнтом',
    fields: [['Коли', '26 листопада, 10:00–10:30']]
  }),
  checklist: proposal('p5', CHECKLIST_ACTION, {
    label: 'Створити чек-лист',
    type: 'checklist',
    title: 'Запуск лендингу'
  }),
  append: proposal('p6', APPEND_ACTION, {
    label: 'Додати текст до нотатки',
    type: 'note',
    title: 'Нотатки з роботи'
  })
}

export const APPLIED: AiActionProposal = {
  ...PROPOSALS.idea,
  id: 'p7',
  status: 'applied',
  result: { ref: { type: 'idea', id: 'i1' }, title: 'Темна тема для розширення' }
}
export const DISMISSED: AiActionProposal = { ...PROPOSALS.note, id: 'p8', status: 'dismissed' }
export const BLOCKED: AiActionProposal = {
  ...PROPOSALS.card,
  id: 'p9',
  problem: 'У базі ще немає жодної дошки.'
}

const message = (over: Partial<AiChatMessage>): AiChatMessage => ({
  id: 'm',
  role: 'assistant',
  text: '',
  at: T0,
  context: null,
  searched: false,
  sources: [],
  actions: [],
  skipped: 0,
  model: 'gemini-2.5-flash',
  ...over
})

export const QUESTION: AiChatMessage = message({
  id: 'm1',
  role: 'user',
  text: 'Що в мене на цьому тижні по клієнтах?',
  searched: true
})
export const QUESTION_WITH_CONTEXT: AiChatMessage = {
  ...QUESTION,
  id: 'm2',
  context: { type: 'note', id: 'n1' },
  searched: false,
  text: 'Стисни цю нотатку до трьох пунктів.'
}
export const ANSWER: AiChatMessage = message({
  id: 'm3',
  text: 'Цього тижня **два** клієнти чекають відповіді: [1] і [2].\n\n- Надіслати рахунок\n- Погодити правки',
  sources: [
    { n: 1, ref: { type: 'note', id: 'n1' }, title: 'Нотатки з роботи', cited: true },
    { n: 2, ref: { type: 'card', id: 'c1' }, title: 'Надіслати рахунок клієнту', cited: true },
    { n: 3, ref: { type: 'idea', id: 'i1' }, title: 'Темна тема для розширення', cited: false }
  ]
})
export const ANSWER_WITH_ACTIONS: AiChatMessage = {
  ...ANSWER,
  id: 'm4',
  text: 'Ось що я пропоную створити:',
  sources: [],
  actions: [PROPOSALS.idea, PROPOSALS.card, APPLIED],
  skipped: 1
}

export const CHAT: AiChat = {
  id: 'chat1',
  title: 'Клієнти цього тижня',
  createdAt: T0 - DAY,
  updatedAt: T0,
  messages: [QUESTION, ANSWER, QUESTION_WITH_CONTEXT, ANSWER_WITH_ACTIONS]
}

export const STATUS: AiStatus = {
  settings: {
    enabled: true,
    preset: 'gemini',
    baseUrl: '',
    model: '',
    dailyLimit: 100,
    price: null,
    smartSearch: true
  },
  baseUrl: 'https://generativelanguage.googleapis.com',
  model: 'gemini-2.5-flash',
  local: false,
  keyHint: '••••1a2b',
  missing: null,
  ready: true,
  consented: true,
  usage: { requests: 12, inputTokens: 8400, outputTokens: 2100, limit: 100 },
  month: {
    month: '2026-12',
    requests: 85,
    inputTokens: 12_400,
    outputTokens: 3100,
    estimated: 0,
    cost: 0,
    priced: 85,
    unpriced: 0
  },
  previousMonth: null,
  price: { input: 0, output: 0, custom: null, typical: null, free: false }
}
