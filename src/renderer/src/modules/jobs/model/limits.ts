import {
  applicationInputSchema,
  companyInputSchema,
  questionInputSchema
} from '@shared/domain/jobs'
import { limitsOf, rangesOf } from '@/lib/form/limits'

export const APPLICATION_L = limitsOf(applicationInputSchema)

export const APPLICATION_R = rangesOf(applicationInputSchema)

export const COMPANY_L = limitsOf(companyInputSchema)

export const QUESTION_L = limitsOf(questionInputSchema)
