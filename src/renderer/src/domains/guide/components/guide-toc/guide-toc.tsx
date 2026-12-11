import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Item, ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { GuideSection } from '../../model/types'

/**
 * The table of contents: one row per section, the one in view is highlighted. The list shows its
 * scrollbar while hovered (the app-wide rule shows it only while scrolling): a long list you point at
 * should say that it scrolls. Narrower with the page (the AI chat open, a small window): at 1280 with the chat a
 * fixed 224px column left the sections ~290px and their buttons cut — below 768px of page only the icons stay, the
 * name in a tooltip.
 */
export function GuideToc({
  sections,
  active,
  onJump
}: {
  sections: Pick<GuideSection, 'id' | 'title' | 'icon'>[]
  active: string
  onJump: (id: string) => void
}): ReactElement {
  return (
    <nav
      data-scroll-hover
      className="relative w-56 shrink-0 overflow-y-auto pb-8 @max-4xl/page:w-44 @max-3xl/page:w-10"
      aria-label="Зміст"
    >
      <ItemGroup className="gap-0.5">
        {sections.map((s) => (
          <Tooltip key={s.id}>
            <TooltipTrigger asChild>
              <Item
                asChild
                size="xs"
                variant={active === s.id ? 'active' : 'default'}
                className="rounded-full px-3 @max-3xl/page:justify-center @max-3xl/page:px-0"
              >
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => onJump(s.id)}
                  aria-current={active === s.id || undefined}
                >
                  <s.icon
                    className={cn(
                      'size-4 shrink-0',
                      active === s.id ? 'text-ink-accent' : 'text-muted-foreground'
                    )}
                  />
                  <ItemContent className="min-w-0 @max-3xl/page:sr-only">
                    <ItemTitle className="w-full truncate font-normal">{s.title}</ItemTitle>
                  </ItemContent>
                </button>
              </Item>
            </TooltipTrigger>
            {/* The name of a section shown only by its icon, or cut in the narrower column. */}
            <TooltipContent side="right">{s.title}</TooltipContent>
          </Tooltip>
        ))}
      </ItemGroup>
    </nav>
  )
}
