import type { ReactElement } from 'react'
import { ArchiveRestore } from 'lucide-react'
import type { Platform } from '@shared/domain/freelance'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import { SectionLabel } from '@/components/common/data/section-label'

/** «Архівні платформи» (the sidebar's «Архів · N» scrolls here): open or bring back to the menu. */
export function ArchivedPlatforms({
  platforms,
  onOpen,
  onRestore
}: {
  platforms: Pick<Platform, 'id' | 'name' | 'color'>[]
  onOpen: (id: string) => void
  onRestore: (id: string) => void
}): ReactElement {
  return (
    <section id="archived" className="col-span-12 flex scroll-mt-4 flex-col gap-2 pt-2">
      <SectionLabel>Архівні платформи</SectionLabel>
      <ItemGroup className="gap-1.5">
        {platforms.map((p) => (
          <Item key={p.id} variant="muted" size="sm">
            <ItemContent className="min-w-0">
              <ItemTitle className="flex items-center gap-2">
                <span
                  className="size-2 rounded-full"
                  style={{ background: p.color ?? 'var(--muted-foreground)' }}
                />
                {p.name}
              </ItemTitle>
            </ItemContent>
            <ItemActions>
              <Button variant="subtle" size="xs" onClick={() => onOpen(p.id)}>
                Відкрити
              </Button>
              <Button variant="subtle" size="xs" onClick={() => onRestore(p.id)}>
                <ArchiveRestore /> Повернути
              </Button>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
    </section>
  )
}
