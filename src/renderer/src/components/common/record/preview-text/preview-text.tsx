import { Fragment, type ReactElement } from 'react'
import { textPreview, type PreviewPart } from '@/lib/format/text-preview'
import { highlightCode } from '@/lib/format/code-language'

/** A fence without a language reads as TypeScript, like every other code block of the app (not guessed per snippet). */
const DEFAULT_LANGUAGE = 'typescript'

/** The bullet `textPreview` puts before a list item; a one-line row drops it. */
const BULLET = '• '

/** A run of lines that are either all text or all code, so a code block is drawn once, not per line. */
interface Run {
  code: boolean
  lang: string
  lines: string[]
}

function runsOf(parts: PreviewPart[], inline: boolean): Run[] {
  const runs: Run[] = []
  for (const part of parts) {
    const text = inline && part.text.startsWith(BULLET) ? part.text.slice(BULLET.length) : part.text
    const last = runs[runs.length - 1]
    const lang = part.lang ?? ''
    if (last && last.code === part.code && last.lang === lang) last.lines.push(text)
    else runs.push({ code: part.code, lang, lines: [text] })
  }
  return runs
}

/**
 * The start of a markdown text for a tile or a list row: text as text, code as code — on the same dark surface and in
 * the mono font as a code block. A tile shows the lines (`whitespace-pre-line` + `line-clamp-*` on its parent); a row
 * (`inline`) joins them with « · ».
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
  const runs = runsOf(textPreview(body, title).parts, !!inline)
  return (
    <>
      {runs.map((run, i) => (
        <Fragment key={i}>
          {i > 0 && (inline ? ' · ' : !run.code && !runs[i - 1].code ? '\n' : '')}
          {run.code ? (
            <span
              className={
                inline
                  ? 'rounded-sm bg-(--code-bg) px-1 font-mono text-(--code-fg)'
                  : 'my-1 block rounded-lg bg-(--code-bg) px-2 py-1 font-mono text-(--code-fg)'
              }
            >
              <code
                className="hljs"
                dangerouslySetInnerHTML={{
                  __html: highlightCode(
                    run.lines.join(inline ? ' ' : '\n'),
                    run.lang || DEFAULT_LANGUAGE
                  )
                }}
              />
            </span>
          ) : (
            run.lines.join(inline ? ' · ' : '\n')
          )}
        </Fragment>
      ))}
    </>
  )
}
