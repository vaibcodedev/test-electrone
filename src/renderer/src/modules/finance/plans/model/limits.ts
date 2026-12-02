import { planSettingsSchema } from '@shared/domain/plans'
import { rangesOf } from '@/lib/form/limits'

export const SETTINGS_R = rangesOf(planSettingsSchema)
