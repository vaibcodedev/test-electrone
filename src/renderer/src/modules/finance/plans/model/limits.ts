import { planSettingsSchema } from '@shared/domain/plans'
import { rangesOf } from '@/lib/limits'

export const SETTINGS_R = rangesOf(planSettingsSchema)
