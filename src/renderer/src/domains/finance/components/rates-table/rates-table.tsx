import type { ReactElement } from 'react'
import type { ExchangeRate } from '@shared/domain/exchange-rates'
import { fmtRate } from '@/lib/format/money'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { rateSourceLine } from '../../plans/model/bank-rates'

/** The bank's latest rates against the hryvnia: selling and buying, where from and when. */
export function RatesTable({ rates }: { rates: ExchangeRate[] }): ReactElement {
  return (
    <Table data-rates-table>
      <TableHeader>
        <TableRow>
          <TableHead>Валюта</TableHead>
          <TableHead className="text-right">Продаж, ₴</TableHead>
          <TableHead className="text-right">Купівля, ₴</TableHead>
          <TableHead>Звідки</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rates.map((r) => (
          <TableRow key={r.currency} data-rate={r.currency}>
            <TableCell className="font-medium">{r.currency}</TableCell>
            <TableCell className="text-right tabular-nums">{fmtRate(r.sell)}</TableCell>
            <TableCell className="text-right tabular-nums">{fmtRate(r.buy)}</TableCell>
            <TableCell className="text-muted-foreground">
              {rateSourceLine(r.source, r.fetchedAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
