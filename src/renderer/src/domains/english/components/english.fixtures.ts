import { PALETTE } from '@shared/colors'
import type { EnglishStats, Word } from '@shared/domain/english'
import type { GapCard } from '@shared/english-gaps'
import type { Pronounce } from '../hooks/use-pronounce'

const NOW = Date.now()
const DAY = 86_400_000

const base = {
  createdAt: NOW - 20 * DAY,
  updatedAt: NOW - DAY,
  deletedAt: null,
  tags: [{ id: 't1', name: 'Робота', color: PALETTE[3], createdAt: 1 }],
  ease: 2.5,
  lapses: 0,
  repetitions: 3,
  notes: ''
}

/** A learned word with every part filled. */
export const WORD: Word = {
  ...base,
  id: 'w1',
  term: 'rollout',
  translation: 'викатка, поступове розгортання',
  kind: 'term',
  transcription: '[ˈrəʊlaʊt]',
  example: 'We will do a staged rollout next week.',
  exampleTranslation: 'Наступного тижня робитимемо поетапну викатку.',
  context: 'Slack, PR review',
  intervalDays: 6,
  dueAt: NOW + 2 * DAY,
  lastReviewedAt: NOW - 4 * DAY,
  stage: 'review'
}

/** A new word: no translation, never reviewed. */
export const WORD_NEW: Word = {
  ...WORD,
  id: 'w2',
  term: 'flaky',
  translation: '',
  kind: 'word',
  transcription: '',
  example: '',
  exampleTranslation: '',
  context: '',
  tags: [],
  repetitions: 0,
  intervalDays: 0,
  dueAt: NOW,
  lastReviewedAt: null,
  stage: 'new'
}

/** Due today, with a lapse. */
export const WORD_DUE: Word = {
  ...WORD,
  id: 'w3',
  term: 'to bite the bullet',
  translation: 'стиснути зуби й зробити',
  kind: 'idiom',
  stage: 'learning',
  lapses: 2,
  dueAt: NOW - 3_600_000
}

export const WORD_HUGE: Word = {
  ...WORD,
  id: 'w4',
  term: 'a very long phrase that does not fit into a single line of the card at all',
  translation: 'дуже довгий переклад, який не вміщується в один рядок картки. '.repeat(4),
  kind: 'phrase',
  example: 'A long example sentence for the wrapping check. '.repeat(6),
  exampleTranslation: 'Довгий приклад для перевірки переносу. '.repeat(6),
  stage: 'mastered'
}

export const RULE: Word = {
  ...WORD,
  id: 'w5',
  term: 'Present Perfect',
  translation: 'Дія в минулому з результатом тепер: have/has + V3.',
  kind: 'rule',
  transcription: '',
  example: 'She [has / have|hint: she] already finished the report.\nI [have] never been to Kyiv.',
  exampleTranslation: '',
  stage: 'learning'
}

export const GAP_CARD: GapCard = {
  before: 'She',
  after: 'already finished the report.',
  answers: ['has'],
  hint: 'has / have',
  sentence: 'She has already finished the report.'
}

const day = (offset: number, answers: number): EnglishStats['days'][number] => {
  const d = new Date(NOW - offset * DAY)
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { day: key, answers, correct: Math.round(answers * 0.8), newWords: answers % 4 }
}

export const STATS: EnglishStats = {
  total: 214,
  due: 9,
  byStage: { new: 31, learning: 48, review: 102, mastered: 33 },
  reviewedToday: 14,
  streakDays: 12,
  nextDueAt: NOW + 3_600_000,
  today: {
    newDone: 6,
    newGoal: 10,
    reviewsDone: 8,
    reviewsLeft: 9,
    newLeft: 4,
    newMore: 21,
    reviewsWaiting: false
  },
  days: Array.from({ length: 30 }, (_, i) => day(29 - i, (i * 7) % 23))
}

/** A pronounce stub: an English voice is available (the real hook reads the browser's voices). */
export const PRONOUNCE: Pronounce = {
  canSpeak: true,
  exact: true,
  accent: 'en-US',
  autoplay: false,
  say: () => undefined
}

export const PRONOUNCE_NO_VOICE: Pronounce = { ...PRONOUNCE, canSpeak: false, exact: false }
