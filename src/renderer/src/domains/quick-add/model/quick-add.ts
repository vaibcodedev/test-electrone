import { quickAddSchema, type QuickAddTarget } from '@shared/domain/system'
import { limitsOf } from '@/lib/form/limits'

/** Same limit as quickAddSchema.text (first line + body in one field). */
export const QUICK_LIMITS = limitsOf(quickAddSchema)

export const TARGET_LABEL: Record<QuickAddTarget, string> = {
  idea: 'Ідея',
  card: 'Завдання',
  claude: 'ШІ-база',
  snippet: 'Сніпет',
  bookmark: 'Закладка',
  word: 'Слово',
  event: 'Подія'
}

/**
 * The record type is a value, not a screen filter: a neutral selected chip, so the dialog keeps one accent
 * (the send button is lime in the dark theme). Same tint as FilterChips tone="neutral".
 */
export const TYPE_CHIP =
  'on:bg-foreground/12 on:text-foreground on:font-medium on:focus-visible:ring-ring'

export const PLACEHOLDER: Record<QuickAddTarget, string> = {
  idea: 'Що спало на думку?',
  card: 'Завдання в першу колонку дошки',
  claude: 'Промт або нотатка про ШІ',
  snippet: 'Назва сніпета, код — з другого рядка',
  bookmark: 'Посилання або назва статті',
  word: 'deploy — розгорнути',
  event: 'Назва події — стане на завтра о 10:00'
}
