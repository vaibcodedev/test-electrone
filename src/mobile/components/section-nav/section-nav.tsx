import type { ReactElement } from 'react'
import { ChevronRight } from 'lucide-react'
import { Item } from '@/components/ui/item'
import { sectionHref } from '../../lib/route'
import { navGroups, sectionIcon } from '../../model/nav'
import type { SectionView } from '../../model/types'

/**
 * The sections the way Vault's menu groups them: the hub with its icon, then its sections with their icons and
 * counts. A group is a tile with rows inside (24 → 6px → 18: the corners stay concentric).
 */
export function SectionNav({ sections }: { sections: SectionView[] }): ReactElement {
  return (
    <nav aria-label="Розділи" className="flex flex-col gap-5">
      {navGroups(sections).map((g) => (
        <section key={g.id} aria-labelledby={`hub-${g.id}`} className="flex flex-col gap-2">
          <h2
            id={`hub-${g.id}`}
            className="flex items-center gap-2 px-1 text-body font-medium text-muted-foreground"
          >
            <g.icon aria-hidden className="size-4" />
            {g.title}
          </h2>
          <ul className="flex flex-col gap-0.5 rounded-2xl bg-surface p-1.5">
            {g.sections.map((s) => {
              const Icon = sectionIcon(s.id)
              return (
                <li key={s.id}>
                  <Item asChild size="xs" className="min-h-12 flex-nowrap gap-3 rounded-xl px-3">
                    <a href={sectionHref(s.id)}>
                      {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
                      <span className="min-w-0 flex-1 truncate text-lead">{s.label}</span>
                      {s.count > 0 && (
                        <span className="text-meta tabular-nums text-muted-foreground">
                          {s.count}
                        </span>
                      )}
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    </a>
                  </Item>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </nav>
  )
}
