import { Fragment, type ReactElement } from 'react'
import { cleanSnippet } from '../../model/palette'

/** Renders FTS snippet with \u0001…\u0002 match markers as <mark>. Markdown is stripped before splitting. */
export function Snippet({ text }: { text: string }): ReactElement {
  // eslint-disable-next-line no-control-regex -- FTS5 snippet() wraps matches in \u0001…\u0002 on purpose
  const parts = cleanSnippet(text).split(/(\u0001[^\u0002]*\u0002)/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('\u0001') ? (
          <mark key={i} className="rounded bg-lime px-0.5 text-lime-foreground">
            {p.slice(1, -1)}
          </mark>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </>
  )
}
