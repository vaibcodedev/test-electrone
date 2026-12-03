import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { Item, ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import type { GuideSection } from '../../model/types'

/**
 * The table of contents: one row per section, the one in view is highlighted. The list shows its
 * scrollbar while hovered (the app-wide rule shows it only while scrolling): a long list you point at
 * should say that it scrolls.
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
    <nav data-scroll-hover className="w-56 shrink-0 overflow-y-auto pb-8" aria-label="Зміст">
      <ItemGroup className="gap-0.5">
        {sections.map((s) => (
          <Item
            key={s.id}
            asChild
            size="xs"
            variant={active === s.id ? 'active' : 'default'}
            className="rounded-full px-3"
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
              <ItemContent className="min-w-0">
                <ItemTitle className="w-full truncate font-normal">{s.title}</ItemTitle>
              </ItemContent>
            </button>
          </Item>
        ))}
      </ItemGroup>
    </nav>
  )
}
