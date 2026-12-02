import { type InterviewQuestion } from '@shared/domain/jobs'

/** Never practised = not «due» yet: a new question used to say «Пора повторити» while its body said «Ще не тренували». */
export const isFresh = (q: InterviewQuestion): boolean => q.repetitions === 0 && q.lapses === 0
