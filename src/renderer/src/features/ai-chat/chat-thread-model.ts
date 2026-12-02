/**
 * The thread's rhythm (docs/design-system.md → Чат ШІ): a readable column, 16px between messages and 12px more
 * before each new question, so a question and its answer read as one turn.
 */
export const COLUMN = 'mx-auto w-full max-w-3xl'
// A question after an answer: the answer's action row already gives the room, a padding on top doubled it.
export const TURN = 'first:pt-0'

/** A start of a request: «…» fills the composer to finish the sentence, a whole question is asked at once. */
export interface Start {
  label: string
  text: string
  send?: boolean
}

export const RECORD_STARTS: Start[] = [
  { label: 'Підсумуй цей запис', text: 'Підсумуй цей запис', send: true },
  { label: 'Запропонуй мітки', text: 'Запропонуй мітки для цього запису', send: true },
  { label: 'Додай план дій', text: 'Додай до запису план дій', send: true }
]
export const APP_STARTS: Start[] = [
  { label: 'Створи чек-лист…', text: 'Створи шаблон чек-листа: ' },
  { label: 'Додай слово…', text: 'Додай в англійську слово: ' },
  { label: 'Додай подію…', text: 'Додай подію на завтра о 10:00: ' },
  { label: 'Як сховати розділ?', text: 'Як сховати розділ меню, яким я не користуюся?', send: true }
]
