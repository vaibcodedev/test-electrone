import type { ReactElement } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'

/** The only addresses a link may open; record links (vault:…) and anything else stay plain text. */
const safeUrl = (url: string): string => (/^(https?:|mailto:|tel:)/i.test(url) ? url : '')

/**
 * Markdown of a record: no raw HTML, no pictures from anywhere (their description instead), links open outside
 * the app.
 */
export function SafeMarkdown({ source }: { source: string }): ReactElement {
  return (
    <div className="selectable prose-vault wrap-anywhere">
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm, remarkBreaks]}
        urlTransform={safeUrl}
        components={{
          img: ({ alt }) => (
            <span className="text-muted-foreground">[Зображення{alt ? `: ${alt}` : ''}]</span>
          ),
          a: ({ href, children }) =>
            href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            )
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
