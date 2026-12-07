import type { ReactElement } from 'react'
import { Trash2 } from 'lucide-react'
import type { CreditTx, Platform } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { fmtDate, fmtMoney } from '@/lib/format/format'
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
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { CREDIT_KIND_LABEL } from '../../../model/labels'

/**
 * Purchases, bonuses, refunds and adjustments of bid credits, newest first. Columns follow the card's own width: a
 * narrow one moves the comment under the date instead of squeezing a column to nothing.
 */
export function CreditsLedger({
  platform,
  txs
}: {
  platform: Platform
  txs: CreditTx[]
}): ReactElement {
  const remove = useApiMutation('credits', 'remove')
  return (
    <Card className="@container py-2">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-5">Дата</TableHead>
            <TableHead>Тип</TableHead>
            <TableHead className="text-right">Кількість</TableHead>
            <TableHead className="text-right">Вартість</TableHead>
            <TableHead className="hidden @2xl:table-cell">Коментар</TableHead>
            <TableHead className="w-12 pr-5" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {txs.map((t) => (
            <TableRow key={t.id} className="group">
              <TableCell className="pl-5 tabular-nums">
                {fmtDate(t.at)}
                {/* Narrow: the comment goes under the date instead of a column squeezed to nothing. */}
                {t.note && (
                  <span className="block max-w-40 truncate text-caption text-muted-foreground @2xl:hidden">
                    {t.note}
                  </span>
                )}
              </TableCell>
              <TableCell>
                <Badge
                  variant={
                    t.kind === 'purchase' ? 'soft' : t.kind === 'bonus' ? 'success' : 'outline'
                  }
                >
                  {CREDIT_KIND_LABEL[t.kind]}
                </Badge>
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {t.amount > 0 ? `+${t.amount}` : t.amount}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {t.cost ? (
                  fmtMoney(t.cost, platform.currency)
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell className="hidden max-w-0 truncate text-muted-foreground @2xl:table-cell">
                {t.note || '—'}
              </TableCell>
              <TableCell className="pr-5 text-right">
                <Confirm
                  title="Видалити запис?"
                  description="Баланс перерахується. Відновити не можна."
                  onConfirm={() => remove.mutate(t.id)}
                >
                  <IconAction
                    label="Видалити запис"
                    className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100"
                  >
                    <Trash2 />
                  </IconAction>
                </Confirm>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  )
}
