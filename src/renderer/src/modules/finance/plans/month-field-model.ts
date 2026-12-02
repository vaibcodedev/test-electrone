import { addMonths } from '@shared/domain/plans'

/** The default deadline of a new plan: a year from its start. */
export const defaultDeadline = (start: string): string => addMonths(start, 11)
