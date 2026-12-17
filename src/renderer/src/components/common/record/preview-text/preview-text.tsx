import { Fragment, type ReactElement } from 'react'
import { textPreview } from '@/lib/format/text-preview'

/** The bullet `textPreview` puts before a list item; a one-line row drops it. */
const BULLET = '• '

/**
 * The start of a markdown text for a tile or a list row: text as text, code as code (the mono font). A tile shows the
 * lines (`whitespace-pre-line` + `line-clamp-*` on its parent); a row (`inline`) joins them with « · ».
 */
export function PreviewText({
  body,
  title,
  inline
}: {
  body: string
  title?: string
  inline?: boolean
}): ReactElement {
  const { parts } = textPreview(body, title)
  return (
    <>
      {parts.map((part, i) => {
        const text =
          inline && part.text.startsWith(BULLET) ? part.text.slice(BULLET.length) : part.text
        return (
          <Fragment key={i}>
            {i > 0 && (inline ? ' · ' : '\n')}
            {part.code ? <span className="font-mono">{text}</span> : text}
          </Fragment>
        )
      })}
    </>
  )
}
