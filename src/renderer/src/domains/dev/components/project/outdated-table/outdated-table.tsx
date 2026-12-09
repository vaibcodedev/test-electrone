import type { ReactElement } from 'react'
import type { OutdatedPackage } from '@shared/domain/dev-deps'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { UPDATE_KIND_BADGE, UPDATE_KIND_HINT, UPDATE_KIND_LABEL } from '../../../model/deps'

/**
 * «Пакет → зараз → остання → оновлення» from `npm outdated`: major first (they may break the code). Versions in mono,
 * the kind of update as a badge with its meaning on hover. A long list scrolls inside the sheet like the rest.
 */
export function OutdatedTable({ packages }: { packages: OutdatedPackage[] }): ReactElement {
  return (
    <Card className="py-2">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[40%] pl-5">Пакет</TableHead>
            <TableHead>Зараз</TableHead>
            <TableHead>Остання</TableHead>
            <TableHead className="w-24 pr-5">Оновлення</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {packages.map((p) => (
            <TableRow key={`${p.name}@${p.current ?? ''}`} data-package={p.name}>
              <TableCell className="pl-5">
                <span className="block truncate font-mono text-caption" title={p.name}>
                  {p.name}
                </span>
              </TableCell>
              <TableCell>
                <span
                  className="block truncate font-mono text-caption text-muted-foreground"
                  title={p.current ?? 'не встановлено'}
                >
                  {p.current ?? '—'}
                </span>
              </TableCell>
              <TableCell>
                <span className="block truncate font-mono text-caption" title={p.latest}>
                  {p.latest}
                </span>
              </TableCell>
              <TableCell className="pr-5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge variant={UPDATE_KIND_BADGE[p.kind]} tabIndex={0}>
                      {UPDATE_KIND_LABEL[p.kind]}
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>{UPDATE_KIND_HINT[p.kind]}</TooltipContent>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
