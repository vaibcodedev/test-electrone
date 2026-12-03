import { useMemo, useRef, type ReactElement } from 'react'
import type { EntitySummary } from '@shared/domain/common'
import { refKey } from '@shared/wikilinks'
import { useEntitySearch } from '@/hooks/app/use-entity-search'
import { useCurrentRecord } from '@/hooks/record/use-current-record'
import { Command, CommandEmpty, CommandGroup, CommandList } from '@/components/ui/command'
import { EntityOption } from '@/components/common/record/entity-options'
import { MenuKeysHint } from '../menu-keys-hint'
import type { MenuListProps } from '../markdown-menus-model'
import { useActiveOption, useMenuKeys } from '../use-menu-keys'

/** The «[[» menu: records to link, recent ones before anything is typed, search hits after. */
export function WikiMenuList({
  query,
  onPick,
  onNothing,
  keysRef,
  onActive
}: MenuListProps & {
  query: string
  onPick: (item: EntitySummary) => void
  /** Enter while nothing is listed: the menu closes and Enter is a new line again. */
  onNothing: () => void
}): ReactElement {
  const list = useRef<HTMLDivElement>(null)
  const found = useEntitySearch(query, { enabled: true, recent: 9, hits: 9 })
  const { searching, loading } = found
  // Not the record being written: it was edited a moment ago and would always top «Нещодавні».
  const self = useCurrentRecord()
  const items = useMemo(
    () => found.items.filter((i) => !self || refKey(i) !== refKey(self)).slice(0, 8),
    [found.items, self]
  )
  const [active, setPicked] = useMenuKeys(items, refKey, onPick, { keysRef }, onNothing)
  useActiveOption(list, active ? `[data-entity="${CSS.escape(active)}"]` : null, onActive)
  return (
    <Command shouldFilter={false} value={active} onValueChange={setPicked} loop>
      <CommandList ref={list} label="Записи для посилання">
        <CommandEmpty>
          {loading ? 'Шукаю…' : searching ? 'Нічого не знайдено' : 'Почніть вводити назву запису'}
        </CommandEmpty>
        {items.length > 0 && (
          <CommandGroup heading={searching ? 'Результати' : 'Нещодавні'}>
            {items.map((item) => (
              <EntityOption key={refKey(item)} item={item} onSelect={() => onPick(item)} />
            ))}
          </CommandGroup>
        )}
      </CommandList>
      <MenuKeysHint />
    </Command>
  )
}
