import type { ReactElement } from 'react'
import { Markdown } from '@/components/common/editor/markdown'
import { Part } from './part'

/** A Markdown field of the record under its label; nothing while it is empty. */
export function MdPart({ label, text }: { label: string; text: string }): ReactElement | null {
  if (!text.trim()) return null
  return (
    <Part label={label}>
      <Markdown source={text} untrusted />
    </Part>
  )
}
