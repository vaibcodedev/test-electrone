import { useMemo, type ReactElement } from 'react'
import { highlight } from '../../lib/highlight'
import { CopyButton } from '../copy-button'

const LANG_LABEL: Record<string, string> = { bash: 'Термінал' }

/**
 * Text to take away: `code` — on the code background with its colours (an install command), the copy button in its
 * corner; `text` — a template or examples as written, on a tile, with «Скопіювати» under it.
 */
export function CodeView({
  text,
  label,
  lang
}: {
  text: string
  label?: string
  /** Set — code in this language; absent — plain text. */
  lang?: string
}): ReactElement {
  const html = useMemo(() => (lang === undefined ? '' : highlight(text, lang)), [text, lang])
  return (
    <section className="flex flex-col gap-2">
      {label && (
        <h2 className="text-caption leading-snug font-semibold text-muted-foreground">{label}</h2>
      )}
      {lang === undefined ? (
        <>
          <p className="selectable rounded-3xl bg-surface px-4 py-3.5 text-body leading-relaxed whitespace-pre-wrap wrap-anywhere">
            {text}
          </p>
          <CopyButton text={text} />
        </>
      ) : (
        <div className="flex items-start gap-1 rounded-2xl bg-(--code-bg) py-1 pr-1 pl-4">
          {/* highlight() escapes the text and adds only class names: no styles, nothing from outside. */}
          <pre
            aria-label={LANG_LABEL[lang]}
            className="selectable min-w-0 flex-1 py-2.5 font-mono text-caption leading-relaxed whitespace-pre-wrap text-(--code-fg) wrap-anywhere"
          >
            <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
          </pre>
          <CopyButton text={text} variant="code" />
        </div>
      )}
    </section>
  )
}
