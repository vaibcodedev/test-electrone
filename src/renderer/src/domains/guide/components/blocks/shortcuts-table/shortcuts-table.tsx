import type { ReactElement } from 'react'
import { DEFAULT_QUICK_ADD, shortcutGroups } from '@/app/shortcuts'
import { useApi } from '@/api/query'
import { Kbd } from '@/components/ui/kbd'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Keys } from '../keys'
import { Sub } from '../sub'

/** Shortcut table built from the same registry the app uses (app/shortcuts.ts) — it never drifts. */
export function ShortcutsTable(): ReactElement {
  const { data: settings } = useApi('settings', 'get')
  const groups = shortcutGroups(settings?.quickAddShortcut ?? DEFAULT_QUICK_ADD)
  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <div key={g.title} className="flex flex-col gap-2">
          <Sub>{g.title}</Sub>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-56">Клавіші</TableHead>
                <TableHead>Що робить</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {g.items.map((it) => (
                <TableRow key={it.label + it.keys.join()}>
                  <TableCell>
                    {it.sequence ? (
                      <span className="flex items-center gap-1.5">
                        <Kbd>{it.keys[0]}</Kbd>
                        <span className="text-caption text-muted-foreground">потім</span>
                        <Kbd>{it.keys[1]}</Kbd>
                      </span>
                    ) : (
                      <Keys keys={it.keys} />
                    )}
                  </TableCell>
                  <TableCell className="text-body">{it.label}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
    </div>
  )
}
