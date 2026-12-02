import { aiConfigSchema, aiKeySchema, type AiPreset } from '@shared/domain/ai'
import { limitsOf, rangesOf } from '@/lib/form/limits'

export const AI_LIMITS = limitsOf(aiConfigSchema)
export const AI_RANGES = rangesOf(aiConfigSchema)
export const KEY_MAX = limitsOf(aiKeySchema).key
export const URL_PATTERN = /^https?:\/\/[^\s/?#]+\S*$/i

export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

/** Under «Модель»: what the recommended model is, and that the list also has every model of the key. */
export function modelHint(preset: AiPreset): string {
  if (!preset.model)
    return preset.local
      ? 'Без вибору — модель, завантажена в програмі. У списку — усі моделі, які вона бачить'
      : 'Назва моделі, як її пише сервіс: виберіть зі списку або впишіть свою'
  const where = preset.local ? `які бачить ${preset.short}` : 'за вашим ключем'
  return `Рекомендована — ${preset.model}. У списку — усі моделі, ${where}, можна вписати свою`
}
