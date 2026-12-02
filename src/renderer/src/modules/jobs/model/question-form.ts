import { type InterviewQuestion } from '@shared/domain/jobs'

export type Form = Pick<
  InterviewQuestion,
  | 'question'
  | 'answer'
  | 'category'
  | 'topic'
  | 'lang'
  | 'difficulty'
  | 'companyId'
  | 'applicationId'
>

export const toForm = (q: InterviewQuestion): Form => ({
  question: q.question,
  answer: q.answer,
  category: q.category,
  topic: q.topic,
  lang: q.lang,
  difficulty: q.difficulty,
  companyId: q.companyId,
  applicationId: q.applicationId
})
