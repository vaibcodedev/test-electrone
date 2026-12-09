import { useId, useRef, useState, type ComponentProps, type ReactElement } from 'react'
import { openUrl } from '@/lib/platform/open-url'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Eye, Image as ImageIcon, Pencil } from 'lucide-react'
import { parseVaultHref } from '@shared/wikilinks'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useDetailMode, useReadOnly } from '@/components/common/record/detail-mode-model'
import { FieldError, FieldLabel } from '@/components/ui/field'
import { overLimitText } from '@/lib/form/limits'
import { CharCount } from '@/components/common/form/char-count'
import { Segmented } from '@/components/common/form/segmented'
import { ShowMore } from '@/components/common/data/show-more'
import { CopyButton } from '@/components/common/actions/copy-button'
import { MarkdownEditor } from '../markdown-editor'
import type { MarkdownEditorHandle } from '../markdown-editor'
import { MarkdownCheatsheet } from './markdown-cheatsheet'
import { useWikiLinkTargets } from '@/hooks/record/use-wiki-link-targets'
import { WikiLink, WikiLinkTargets } from './wiki-link'
import remarkBreaks from 'remark-breaks'

/** Record links (`vault:note/<id>`) survive; everything else goes through react-markdown's safe-URL filter. */
const urlTransform = (url: string): string => (parseVaultHref(url) ? url : defaultUrlTransform(url))
/** Untrusted text keeps only record links: they open a record here and carry nothing out. */
const vaultOnly = (url: string): string => (parseVaultHref(url) ? url : '')

function Pre(props: ComponentProps<'pre'>): ReactElement {
  // Extract raw text of the code block for the copy button.
  const text = extractText(props.children)
  return (
    <div className="group/code relative">
      <pre {...props} />
      <CopyButton
        text={text}
        variant="code"
        className="absolute top-2 right-2 opacity-0 transition-opacity group-hover/code:opacity-100 group-focus-within/code:opacity-100 focus-visible:opacity-100"
      />
    </div>
  )
}

function extractText(node: unknown): string {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(extractText).join('')
  if (node && typeof node === 'object' && 'props' in node) {
    return extractText((node as { props: { children?: unknown } }).props.children)
  }
  return ''
}

/**
 * Images from the internet don't load by themselves (they would reveal your IP and work as tracking pixels,
 * e.g. in text captured by the Chrome extension): a quiet placeholder loads the image on click.
 */
function ExternalImage({ src, alt }: { src?: string; alt?: string }): ReactElement | null {
  const [shown, setShown] = useState(false)
  const external = !!src && /^https?:/i.test(src)
  if (!src) return null
  if (!external || shown) return <img src={src} alt={alt ?? ''} className="max-w-full rounded-xl" />
  let host = src
  try {
    host = new URL(src).host
  } catch {
    /* keep raw */
  }
  return (
    <Button
      variant="subtle"
      size="sm"
      className="my-1 max-w-full"
      onClick={() => setShown(true)}
      title={src}
    >
      <ImageIcon />
      <span className="truncate">
        Показати зображення{alt ? ` «${alt}»` : ''} з {host}
      </span>
    </Button>
  )
}

/**
 * Renders GitHub-flavoured markdown with highlighted code blocks; links open in the system browser, record links
 * («[[», shared/wikilinks.ts) open the record. `untrusted` — text written by a model about data it was given: a link
 * or a picture there could carry that data out (a click, a loaded image), so web links are plain text and pictures
 * only their description; record links (the chat's [1] sources) still open the record.
 */
export function Markdown({
  source,
  className,
  untrusted = false
}: {
  source: string
  className?: string
  untrusted?: boolean
}): ReactElement {
  const targets = useWikiLinkTargets(source)
  return (
    <WikiLinkTargets value={targets}>
      <div className={cn('prose-vault wrap-anywhere', className)}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkBreaks]}
          rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
          urlTransform={untrusted ? vaultOnly : urlTransform}
          components={{
            pre: Pre,
            img: ({ src, alt }) =>
              untrusted ? (
                alt ? (
                  <span>{alt}</span>
                ) : null
              ) : (
                <ExternalImage src={typeof src === 'string' ? src : undefined} alt={alt} />
              ),
            a: ({ href, children }) => {
              const target = parseVaultHref(href)
              if (target) return <WikiLink target={target}>{children}</WikiLink>
              if (untrusted) return <span>{children}</span>
              return (
                <a
                  href={href}
                  onClick={(e) => {
                    e.preventDefault()
                    if (href && /^(https?|mailto):/i.test(href)) void openUrl(href)
                  }}
                >
                  {children}
                </a>
              )
            }
          }}
        >
          {source}
        </ReactMarkdown>
      </div>
    </WikiLinkTargets>
  )
}

/**
 * Markdown field: the Markdown editor for writing (MarkdownEditor: regular font, grows with the text, record links
 * as chips, «/» and «[[» menus) + rendered preview. Mode switch is a shadcn ToggleGroup above the content, never on
 * top of the text; «?» next to it — the syntax and the keys.
 */
export function MarkdownField({
  value,
  onChange,
  placeholder = 'Пишіть у Markdown: / — меню блоків, [[ — посилання на запис',
  minHeight = '160px',
  className,
  defaultMode,
  label,
  maxLength,
  fold = true
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  minHeight?: string
  className?: string
  defaultMode?: 'edit' | 'preview'
  label?: string
  /** From the schema (limitsOf); the counter appears in the label row after 80%. */
  maxLength?: number
  /**
   * While reading, a text taller than ~16 lines folds under «Показати повністю» (a wall of text pushed tags,
   * links and dates out of reach). Off for a field that is the record itself (a Claude prompt).
   */
  fold?: boolean
}): ReactElement | null {
  const viewMode = useReadOnly()
  // A record has its own view mode (it has `save`); outside one (week review, «Про дошку») there is none.
  const inRecord = !!useDetailMode().save
  const id = useId()
  const editor = useRef<MarkdownEditorHandle>(null)
  // In record editing «Редагувати» means writing, so the field opens on «Текст». Outside a record a filled
  // field opens on «Перегляд»: otherwise its text (and «- [ ]» checkboxes) would only ever show as raw markdown.
  const [mode, setMode] = useState<'edit' | 'preview'>(
    defaultMode ?? (inRecord || !value.trim() ? 'edit' : 'preview')
  )
  // Longer than the limit (stored before the limit was lowered): an error in either tab, so the record can't be
  // saved with it (useHoldWhileInvalid reads `data-invalid`).
  const over = !!maxLength && value.length > maxLength
  // Record view mode: rendered text only; an empty field disappears.
  if (viewMode) {
    if (!value.trim()) return null
    return (
      <div data-has-content className={cn('flex flex-col gap-2', className)}>
        {label && <FieldLabel>{label}</FieldLabel>}
        {/* Folded at 24rem with «Показати повністю», no inner scroll; the clip starts 8px over the first line, which
            begins at its capitals (globals.css): «Й» and ascenders are not cut. */}
        <ShowMore enabled={fold && 'auto'} collapsedClass="-mt-2 max-h-98 overflow-hidden pt-2">
          <Markdown source={value} />
        </ShowMore>
      </div>
    )
  }
  return (
    // group/field: the «N / max» counter (CharCount) shows while the text is being written. min-w-0: a parent flex
    // row never widens for the text.
    <div
      data-invalid={over || undefined}
      className={cn('group/field flex min-w-0 flex-col gap-2', className)}
    >
      {/* The label row is as high as the label (the h-7 toggle sits -my-1.5 in it), so label → control stays 8px.
          In a narrow field the counter takes no place until 80%: held invisible, it pushed the toggle down. */}
      <div className="@container">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
          <div className="flex grow items-center justify-between gap-2">
            {label ? (
              // The editor is no <textarea> a label could point at: it is named by the label's id, and a click on
              // the label puts the caret in it, as with a textarea.
              <FieldLabel
                id={`${id}-label`}
                className="whitespace-nowrap"
                onClick={() => mode === 'edit' && editor.current?.focus()}
              >
                {label}
              </FieldLabel>
            ) : (
              <span />
            )}
            <CharCount
              length={value.length}
              max={maxLength}
              className={cn('ml-auto', value.length < (maxLength ?? 0) * 0.8 && '@max-md:hidden')}
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            {mode === 'edit' && <MarkdownCheatsheet />}
            <Segmented
              size="xs"
              className="-my-1.5 h-7 shrink-0 p-0.5 [&>button]:h-6 [&>button]:px-2.5 [&>button]:text-meta"
              value={mode}
              onChange={setMode}
              options={[
                {
                  value: 'edit',
                  label: (
                    <>
                      <Pencil /> Текст
                    </>
                  )
                },
                {
                  value: 'preview',
                  label: (
                    <>
                      <Eye /> Перегляд
                    </>
                  )
                }
              ]}
            />
          </div>
        </div>
      </div>
      {mode === 'edit' ? (
        <MarkdownEditor
          ref={editor}
          id={id}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          maxLength={maxLength}
          minHeight={minHeight}
          labelledBy={label ? `${id}-label` : undefined}
          invalid={over}
        />
      ) : (
        // «Перегляд» shows the text as it will read: no box, flush with the label. A bg-surface box with px-5 was
        // invisible on a surface card and left only a stray 20px indent. As tall as the editor at most
        // (min(50vh, 26rem)), then it scrolls inside: a long text no longer stretched the page; a word longer than
        // the line wraps (Markdown) instead of scrolling sideways.
        <div
          data-md-preview
          className="-mt-2 max-h-[min(50vh,26rem)] min-w-0 cursor-text overflow-y-auto pt-2"
          style={{ minHeight: `calc(${minHeight} / 2)` }}
          onDoubleClick={() => setMode('edit')}
          title="Подвійний клік — редагувати"
        >
          {value.trim() ? (
            <Markdown source={value} />
          ) : (
            <span className="text-body text-muted-foreground">
              Порожньо. Перемкніться на «Текст», щоб написати.
            </span>
          )}
        </div>
      )}
      {/* A text stored before the limit was lowered: it opens and can be shortened, nothing is cut. */}
      {maxLength !== undefined && value.length > maxLength && (
        <FieldError className="text-caption">{overLimitText(value.length, maxLength)}</FieldError>
      )}
    </div>
  )
}
