import { useMemo, useRef, type ReactElement } from 'react'
import { filterSlashCommands, type SlashCommand } from '@/lib/md-editor/slash-commands'
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandShortcut
} from '@/components/ui/command'
import { MenuKeysHint } from '../menu-keys-hint'
import { SLASH_ICON, type MenuListProps } from '../markdown-menus-model'
import { useActiveOption, useMenuKeys } from '../use-menu-keys'

/** The «/» menu: blocks to insert, filtered by what follows the `/`. */
export function SlashMenuList({
  query,
  onRun,
  keysRef,
  onActive
}: MenuListProps & {
  query: string
  onRun: (command: SlashCommand) => void
}): ReactElement {
  const list = useRef<HTMLDivElement>(null)
  const items = useMemo(() => filterSlashCommands(query), [query])
  const [active, setPicked] = useMenuKeys(items, (c) => c.id, onRun, { keysRef })
  useActiveOption(list, active ? `[data-slash="${active}"]` : null, onActive)
  return (
    <Command shouldFilter={false} value={active} onValueChange={setPicked} loop>
      <CommandList ref={list} label="Блоки для вставки">
        <CommandGroup heading="Блоки">
          {items.map((c) => {
            const Icon = SLASH_ICON[c.id]
            return (
              <CommandItem key={c.id} value={c.id} data-slash={c.id} onSelect={() => onRun(c)}>
                <Icon />
                <span className="min-w-0 flex-1 truncate">{c.label}</span>
                <CommandShortcut className="font-mono tracking-normal">{c.markup}</CommandShortcut>
              </CommandItem>
            )
          })}
        </CommandGroup>
      </CommandList>
      <MenuKeysHint />
    </Command>
  )
}
