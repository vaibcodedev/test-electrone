import type { ReactElement } from 'react'
import ReactMarkdown, { type ExtraProps } from 'react-markdown'
import remarkBreaks from 'remark-breaks'
import remarkGfm from 'remark-gfm'
import { parseVaultHref } from '@shared/wikilinks'
import { highlight } from '../../lib/highlight'
import { CopyButton } from '../copy-button'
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

type Element = NonNullable<ExtraProps['node']>
type ElementContent = Element['children'][number]

/** The text of a code element as written (react-markdown passes the parsed tree as `node`). */
function hastText(node: Element | ElementContent | undefined): string {
  if (!node) return ''
  if (node.type === 'text') return node.value
  return 'children' in node ? node.children.map(hastText).join('') : ''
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
          // A wide table scrolls inside its own box: the page never moves sideways.
          table: ({ children }) => (
            <div
              role="region"
              aria-label="Таблиця"
              tabIndex={0}
              className="max-w-full scroll-fade-x overflow-x-auto overscroll-x-contain"
            >
              <table>{children}</table>
            </div>
          ),
          // A code block: highlighted like on the computer, with «Скопіювати» always shown (no hover on a phone).
          pre: ({ node }) => {
            const code = node?.children.find(
              (c): c is Element => c.type === 'element' && c.tagName === 'code'
            )
            const classes = code?.properties.className
            const lang = (Array.isArray(classes) ? classes : [])
              .map(String)
              .find((c) => c.startsWith('language-'))
              ?.slice('language-'.length)
            const text = hastText(code).replace(/\n$/, '')
            // highlight() escapes the text and adds only class names: no styles, nothing from outside.
            const html = highlight(text, lang)
            return (
              <div className="flex items-start gap-1 rounded-xl bg-(--code-bg) py-1 pr-1">
                <pre className="min-w-0 flex-1 bg-transparent! py-3! pr-0!">
                  <code className="hljs" dangerouslySetInnerHTML={{ __html: html }} />
                </pre>
                <CopyButton text={text} variant="code" />
              </div>
            )
          }
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
