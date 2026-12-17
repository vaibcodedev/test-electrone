/** The prompt for an outside model and the run. */

import { z } from 'zod'
import { IMPORT_DEFS } from './defs'
import { IMPORT_KINDS, IMPORT_MAX_ITEMS, type ImportKind } from './kinds'
import { IMPORT_TAGS_RULE } from './tags'

/** Prompt for Claude / ChatGPT: the answer is pasted back into the import dialog. */
export function importPrompt(kind: ImportKind): string {
  const def = IMPORT_DEFS[kind]
  return [
    `Склади ${def.label} для: <опиши, що потрібно>.`,
    'Відповідай ТІЛЬКИ JSON без пояснень і без тексту довкола, точно в такому форматі:',
    '',
    JSON.stringify(def.example, null, 2),
    '',
    'Правила:',
    ...[...def.rules, IMPORT_TAGS_RULE].map((r) => `- ${r};`),
    `- не більше ${IMPORT_MAX_ITEMS} записів;`,
    '- мова пояснень — українська.'
  ].join('\n')
}

export const importRunSchema = z.object({ kind: z.enum(IMPORT_KINDS), payload: z.unknown() })

export interface ImportResult {
  created: number
  /** First created record (to open it right away). */
  firstId?: string
  /** Items left out as already in Vault (or repeated in the file): the same link, the same word. */
  skipped?: number
}
