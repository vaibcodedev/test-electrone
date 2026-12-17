import type { InterviewQuestion } from '@shared/domain/jobs'
import { tagNames } from '@shared/domain/import'

/**
 * A question in the JSON import's format («Скопіювати як JSON»). The exact category, not the group: «behavioral»
 * comes back as «behavioral», not as the first non-technical one. Where it was asked (company, application) is a
 * link to other records and stays out, as in the import.
 */
export function questionJson(q: InterviewQuestion): Pick<
  InterviewQuestion,
  'question' | 'answer' | 'category' | 'topic' | 'difficulty' | 'lang'
> & {
  tags?: string[]
} {
  return {
    question: q.question,
    answer: q.answer,
    category: q.category,
    topic: q.topic,
    difficulty: q.difficulty,
    lang: q.lang,
    ...tagNames(q.tags)
  }
}
