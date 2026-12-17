import type { ReactElement } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { MarkdownField } from '@/components/common/editor/markdown'

/** Markdown with its own label row (Текст / Перегляд switch sits next to the label, never over text). */
export function AutoMarkdown({
  value,
  onSave,
  placeholder,
  minHeight,
  label,
  optional,
  maxLength,
  fold = true
}: {
  value: string
  onSave: (value: string) => void
  placeholder?: string
  minHeight?: string
  label?: string
  /** May stay empty: «(необов’язково)» after the label. */
  optional?: boolean
  /** From the schema (limitsOf): typing past it is impossible, so autosave never gets rejected. */
  maxLength?: number
  /** Long text folds under «Показати повністю» while reading (MarkdownField); off where the text is the record. */
  fold?: boolean
}): ReactElement {
  const [draft, setDraft] = useAutosave(value, onSave, 800)
  return (
    <MarkdownField
      value={draft}
      onChange={setDraft}
      defaultMode="edit"
      placeholder={placeholder}
      minHeight={minHeight}
      label={label}
      optional={optional}
      maxLength={maxLength}
      fold={fold}
    />
  )
}
