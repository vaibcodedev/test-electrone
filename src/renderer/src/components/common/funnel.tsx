import type { ReactElement } from 'react'
import { fmtNumber } from '@/lib/format/format'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { WithRate } from './with-rate'
import { rowProps, type FunnelColumn, type FunnelStep } from './funnel-model'

// Stats screens take the count cell and the column type from here with the funnel.
export { WithRate } from './with-rate'
export type { FunnelColumn, FunnelStep } from './funnel-model'

/**
 * Conversion funnel (sent → replied → interview → contract): one bar per step against the first
 * step, the count and its share of the first step on the right. Lives inside a `Card`, so the
 * track is `bg-card` (a `surface` track would vanish on the tile).
 */
export function Funnel({ steps }: { steps: FunnelStep[] }): ReactElement {
  const base = steps[0]?.value ?? 0
  const max = Math.max(1, base)
  return (
    <div className="flex flex-col gap-3">
      {steps.map((s, i) => (
        <div key={s.label} className="grid grid-cols-[130px_1fr_90px] items-center gap-3">
          <span className="text-body">{s.label}</span>
          <Progress
            value={(s.value / max) * 100}
            aria-label={s.label}
            className="h-3 bg-card *:data-[slot=progress-indicator]:rounded-full *:data-[slot=progress-indicator]:bg-chart-1"
          />
          {/* The same «12 · 33,3%» as the FunnelTable cells. */}
          <span className="text-right text-body tabular-nums">
            {i > 0 && base > 0 ? (
              <WithRate value={s.value} rate={(s.value / base) * 100} />
            ) : (
              fmtNumber(s.value)
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

/**
 * Funnel split by a group (task type, template, job board, resume…): the group name, then the
 * given numeric columns aligned right.
 */
export function FunnelTable<R extends { key: string; label: string }>({
  title,
  description,
  rows,
  columns,
  groupHeader,
  empty = 'Поки немає даних за період.',
  onRowClick
}: {
  title: string
  description: string
  rows: R[]
  columns: FunnelColumn<R>[]
  /** Header of the group column; empty by default — the card title already names it. */
  groupHeader?: string
  empty?: string
  /** Rows open something (the platform's stats): clickable and reachable with Tab, Enter / Space. */
  onRowClick?: (row: R) => void
}): ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-body text-muted-foreground">{empty}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{groupHeader}</TableHead>
                {columns.map((c, i) => (
                  <TableHead key={i} className="text-right">
                    {c.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.key} {...(onRowClick && rowProps(() => onRowClick(r)))}>
                  <TableCell className="max-w-48 truncate font-medium" title={r.label}>
                    {r.label}
                  </TableCell>
                  {columns.map((c, i) => (
                    <TableCell key={i} className="text-right tabular-nums">
                      {c.cell(r)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
