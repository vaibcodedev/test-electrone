import { useMemo, type ReactElement } from 'react'
import { highlightCode } from '@/lib/format/code-language'
import { cn } from '@/lib/utils'

/** Read-only highlighted code (cheap: highlight.js, no editor instance). */
export function CodeBlock({
  code,
  language = 'typescript',
  className,
  maxLines,
  preview
}: {
  code: string
  language?: string
  className?: string
  maxLines?: number
  /**
   * Card preview: no scrolling or scrollbars, lines wrap, only the first `maxLines` (default 6) are shown with a
   * soft fade when clipped; not interactive, so the surrounding card stays clickable.
   */
  preview?: boolean
}): ReactElement {
  const limit = preview ? (maxLines ?? 6) : maxLines
  const lines = code.split('\n')
  const clipped = !!limit && lines.length > limit
  const shown = limit ? lines.slice(0, limit).join('\n') : code
  const htmlOut = useMemo(() => highlightCode(shown, language), [shown, language])
  if (preview) {
    return (
      <pre
        aria-hidden
        className={cn(
          'pointer-events-none relative overflow-hidden rounded-2xl bg-(--code-bg) p-4 font-mono text-caption leading-relaxed whitespace-pre-wrap text-(--code-fg) select-none wrap-anywhere',
          // The last lines fade into the code's own background: a mask on the whole block faded the dark box
          // itself into the light card — a grey «fog» over the bottom.
          clipped &&
            'after:absolute after:inset-x-0 after:bottom-0 after:h-2/5 after:bg-linear-to-b after:from-transparent after:to-(--code-bg)',
          className
        )}
      >
        <code className="hljs" dangerouslySetInnerHTML={{ __html: htmlOut }} />
      </pre>
    )
  }
  return (
    <pre
      className={cn(
        'selectable overflow-x-auto overflow-y-hidden rounded-2xl bg-(--code-bg) p-4 font-mono text-caption leading-relaxed text-(--code-fg)',
        className
      )}
    >
      <code className="hljs" dangerouslySetInnerHTML={{ __html: htmlOut }} />
    </pre>
  )
}
