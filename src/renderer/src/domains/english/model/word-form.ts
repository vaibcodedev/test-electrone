import type { KeyboardEvent } from 'react'
import { wordInputSchema, type Word } from '@shared/domain/english'
import { tagNames } from '@shared/domain/import'
import { limitsOf } from '@/lib/form/limits'

export const WORD_LIMITS = limitsOf(wordInputSchema)

/** One-line fields shown in a Textarea (a long value wraps while reading): Enter adds no line break, as in InlineTitle. */
export const noEnter = (e: KeyboardEvent): void => {
  if (e.key === 'Enter') e.preventDefault()
}

export const oneLine = (v: string): string => v.replace(/\n/g, ' ')

export type WordForm = Pick<
  Word,
  | 'term'
  | 'translation'
  | 'kind'
  | 'transcription'
  | 'example'
  | 'exampleTranslation'
  | 'context'
  | 'notes'
>

export function toWordForm(w: Word): WordForm {
  return {
    term: w.term,
    translation: w.translation,
    kind: w.kind,
    transcription: w.transcription,
    example: w.example,
    exampleTranslation: w.exampleTranslation,
    context: w.context,
    notes: w.notes
  }
}

/** A word in the JSON import's format («Скопіювати як JSON»): its editable fields and tags by name. */
export function wordJson(w: Word): WordForm & { tags?: string[] } {
  return { ...toWordForm(w), ...tagNames(w.tags) }
}

export type SetField = <K extends keyof WordForm>(key: K, value: WordForm[K]) => void
