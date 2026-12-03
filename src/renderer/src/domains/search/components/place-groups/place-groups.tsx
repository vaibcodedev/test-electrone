import type { ReactElement } from 'react'
import type { NavItem } from '@/app/navigation'
import { CommandGroup, CommandItem, CommandShortcut } from '@/components/ui/command'
import { VALUE, type PaletteAction } from '../../model/palette'

/** «Розділи» (with their Alt N while nothing is typed) and «Дії» that match the text. */
export function PlaceGroups({
  navMatches,
  actionMatches,
  query,
  go
}: {
  navMatches: NavItem[]
  actionMatches: PaletteAction[]
  query: string
  go: (route: string) => void
}): ReactElement {
  return (
    <>
      {navMatches.length > 0 && (
        <CommandGroup heading="Розділи">
          {navMatches.map((n, i) => (
            <CommandItem key={n.path} value={VALUE.nav(n.path)} onSelect={() => go(n.path)}>
              <n.icon />
              {n.label}
              {i < 9 && !query && <CommandShortcut>Alt {i + 1}</CommandShortcut>}
            </CommandItem>
          ))}
        </CommandGroup>
      )}

      {actionMatches.length > 0 && (
        <CommandGroup heading="Дії">
          {actionMatches.map((a) => (
            <CommandItem key={a.id} value={VALUE.action(a.id)} onSelect={a.run}>
              {a.icon}
              {a.label}
              {a.shortcut && <CommandShortcut>{a.shortcut}</CommandShortcut>}
            </CommandItem>
          ))}
        </CommandGroup>
      )}
    </>
  )
}
