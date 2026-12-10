import type { ReactElement } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'
import { parseVaultHref } from '@shared/wikilinks'
import { highlight } from '../../lib/highlight'
import { recordHref } from '../../lib/route'
import { linkedRecord, sectionIcon } from '../../model/nav'
import { PHONE_SECTIONS } from '@shared/domain/phone'

/**
 * The only addresses a link may open: the web, mail and phone outside the app; a record link (vault:idea/…) — that
 * record on the phone, when the phone shows its type. Anything else stays plain text.
 */
function safeUrl(url: string): string {
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url
  const ref = parseVaultHref(url)
  const to = ref && linkedRecord(ref.type, ref.id)
  return to ? recordHref(to.section, to.key) : ''
}

const sectionOf = (href: string): (typeof PHONE_SECTIONS)[number] | undefined =>
  PHONE_SECTIONS.find((s) => href.startsWith(`#/s/${s}/`))

/**
 * Markdown of a record with Vault's typography (`.prose-vault`): no raw HTML, no pictures from anywhere (their
 * description instead), code blocks in the code colours, record links open the record here, web links open outside.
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
          a: ({ href, children }) => {
            if (!href) return <span>{children}</span>
            const section = sectionOf(href)
            if (!section)
              return (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              )
            const Icon = sectionIcon(section)
            return (
              <a href={href}>
                {Icon && <Icon aria-hidden className="mr-1 inline size-4 align-text-bottom" />}
                {children}
              </a>
            )
          },
          code: ({ className, children }) => {
            const lang = /language-([\w-]+)/.exec(className ?? '')?.[1]
            if (!lang) return <code>{children}</code>
            // highlight() escapes the text and adds only class names: no styles, nothing from outside.
            const html = highlight(String(children).replace(/\n$/, ''), lang)
            return <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
          }
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
