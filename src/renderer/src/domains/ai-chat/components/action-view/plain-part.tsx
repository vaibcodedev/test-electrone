import type { ReactElement } from 'react'
import { Part } from './part'

/** A plain-text field of the record under its label; nothing while it is empty. */
export function PlainPart({ label, text }: { label: string; text: string }): ReactElement | null {
  if (!text.trim()) return null
  return (
    <Part label={label}>
      <p className="text-lead leading-relaxed whitespace-pre-wrap wrap-anywhere">{text}</p>
    </Part>
  )
}
