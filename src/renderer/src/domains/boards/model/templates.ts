import type { CardTemplate } from '@shared/domain/boards'
import { plural } from '@/lib/format/format'
import { PRIORITY_LABEL } from './labels'

/** «3 підзавдання · Високий · 2 мітки» under a template's title; a bare one says what it gives. */
export function templateSummary(t: CardTemplate): string {
  const parts = [
    t.checklist.length &&
      `${t.checklist.length} ${plural(t.checklist.length, ['підзавдання', 'підзавдання', 'підзавдань'])}`,
    t.priority !== 'none' && PRIORITY_LABEL[t.priority],
    t.tagIds.length && `${t.tagIds.length} ${plural(t.tagIds.length, ['мітка', 'мітки', 'міток'])}`,
    t.description.trim() && 'з описом'
  ].filter((p): p is string => typeof p === 'string' && p !== '')
  return parts.length ? parts.join(' · ') : 'Лише назва'
}
