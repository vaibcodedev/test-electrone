import type { ReactElement } from 'react'
import type { FunnelRow } from '@shared/domain/freelance'
import { fmtPercent } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { WithRate } from '@/components/common/data/funnel'

/** The 30-day funnel by platform; a row opens that platform's stats. */
export function FunnelTable({
  rows,
  totals,
  showCredits,
  paysCredits,
  onOpen
}: {
  rows: FunnelRow[]
  totals: FunnelRow | undefined
  showCredits: boolean
  paysCredits: (platformId: string) => boolean
  onOpen: (platformId: string) => void
}): ReactElement {
  return (
    // Narrow page (chat beside): replies, interviews and spent credits are hidden; platform, sent and contracts stay.
    <div className="@container">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Платформа</TableHead>
            <TableHead className="text-right">Відгуки</TableHead>
            <TableHead className="text-right hidden @lg:table-cell">Відповіді</TableHead>
            <TableHead className="text-right hidden @lg:table-cell">Інтерв’ю</TableHead>
            <TableHead className="text-right">Контракти</TableHead>
            {/* «Витрачено», not the credits' name: next to the balance card it read as a balance. */}
            {showCredits && (
              <TableHead
                className="text-right hidden @xl:table-cell"
                title="Кредити на платні відгуки (разом із бустом)"
              >
                Витрачено
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.key} className="cursor-pointer" onClick={() => onOpen(r.key)}>
              <TableCell className="font-medium">
                {/* The row opens on click; the name is the way in from the keyboard. */}
                <Button
                  variant="link"
                  className="font-medium text-foreground no-underline hover:underline"
                  aria-label={`Статистика ${r.label}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpen(r.key)
                  }}
                >
                  {r.label}
                </Button>
              </TableCell>
              <TableCell className="text-right tabular-nums">{r.sent}</TableCell>
              <TableCell className="text-right tabular-nums hidden @lg:table-cell">
                <WithRate value={r.replied} rate={r.replyRate} />
              </TableCell>
              <TableCell className="text-right tabular-nums hidden @lg:table-cell">
                {r.interview}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                <WithRate value={r.hired} rate={r.hireRate} />
              </TableCell>
              {showCredits && (
                <TableCell className="text-right tabular-nums hidden @xl:table-cell">
                  {r.credits > 0 || paysCredits(r.key) ? (
                    r.credits
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
          {totals && rows.length > 1 && (
            <TableRow className="font-medium hover:bg-transparent">
              <TableCell>Усього</TableCell>
              <TableCell className="text-right tabular-nums">{totals.sent}</TableCell>
              <TableCell className="text-right tabular-nums hidden @lg:table-cell">
                {totals.replied}{' '}
                <span className="font-normal text-muted-foreground">
                  · {fmtPercent(totals.replyRate)}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums hidden @lg:table-cell">
                {totals.interview}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {totals.hired}{' '}
                <span className="font-normal text-muted-foreground">
                  · {fmtPercent(totals.hireRate)}
                </span>
              </TableCell>
              {showCredits && (
                <TableCell className="text-right tabular-nums hidden @xl:table-cell">
                  {totals.credits}
                </TableCell>
              )}
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )
}
