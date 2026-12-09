import type { ReactElement } from 'react'
import { Image as ImageIcon } from 'lucide-react'
import { hostOf, isWebUrl } from '@/lib/format/untrusted-url'
import { UntrustedLink } from '../untrusted-link'

/** Inline icon in running text, as the record links have it (wiki-link). */
const INLINE_ICON = 'mr-1 inline size-4 align-text-bottom'

/**
 * A picture in a model's text (`Markdown untrusted`) is never loaded: its address could carry the data the model
 * read (`![](https://…/?d=…)` works as soon as it loads). In its place — its description and where it is; a web
 * address opens in the browser only after the confirmation that shows it whole (UntrustedLink). There is no `<img>`.
 */
export function UntrustedImage({ src, alt }: { src?: string; alt?: string }): ReactElement {
  const name = alt?.trim() ? `Зображення «${alt.trim()}»` : 'Зображення'
  if (!isWebUrl(src))
    return (
      <span data-untrusted-image className="text-muted-foreground">
        <ImageIcon aria-hidden className={INLINE_ICON} />
        {name}
      </span>
    )
  return (
    <UntrustedLink href={src} className="text-muted-foreground">
      <ImageIcon aria-hidden className={INLINE_ICON} />
      <span data-untrusted-image>
        {name} з {hostOf(src)}
      </span>
    </UntrustedLink>
  )
}
