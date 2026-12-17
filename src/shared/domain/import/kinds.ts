/** What can be imported. */

import { z } from 'zod'

/**
 * Bulk import from JSON (pasted text, a .json file or an AI answer).
 * One description per kind: payload schema (built from the module's own input schema, so limits match the
 * server), an example, rules for the AI prompt and a preview. Adding a kind = one entry here + one handler
 * registered in main (ImportService) — no switch statements anywhere (docs/design-system.md → Импорт из JSON).
 */
export const IMPORT_KINDS = [
  'checklist',
  'question',
  'word',
  'snippet',
  'template',
  'redflag',
  'idea',
  'bookmark',
  'library',
  'note',
  'problem',
  'claude',
  'company',
  'case',
  'component'
] as const

export type ImportKind = (typeof IMPORT_KINDS)[number]

export const IMPORT_MAX_ITEMS = 500

export interface ImportKindDef {
  /** Shown in the dialog title: «Імпорт — {label}». */
  label: string
  /** One noun per plural form for «Імпортувати N …». */
  forms: [string, string, string]
  /** Short description for the dialog. */
  hint: string
  schema: z.ZodType
  example: unknown
  /** Extra lines for the AI prompt. */
  rules: string[]
  /** Titles for the preview after a successful parse. */
  preview: (data: unknown) => string[]
}
