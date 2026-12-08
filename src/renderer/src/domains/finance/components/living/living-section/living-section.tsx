import { memo, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { type LivingLimit, type LivingRow } from '@shared/domain/finance'
import { KEEP_PERIOD, useApi, useApiMutation, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { CardState } from '../../card-state'
import { LivingLimitDialog } from '../../dialogs/living-limit-dialog'
import { monthName } from '@/lib/format/month'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { NO_ROWS, totalsText } from '../../../model/living'
import { QuickSpend } from '../quick-spend'
import { LimitItem } from '../limit-item'

/** «На життя» on Витрати: a limit per category, the month's spending against it, a quick entry. */
export const LivingSection = memo(function LivingSection({
  month
}: {
  month: string
}): ReactElement {
  const query = useInPlaceApi('finance', 'living', { month }, KEEP_PERIOD)
  const { data } = query
  const { data: limits = [] } = useApi('finance', 'livingLimits')
  const remove = useApiMutation('finance', 'removeLivingLimit', {
    successMessage: 'Ліміт видалено'
  })
  const dialog = useEditDialog<LivingLimit>()
  const rows = data?.rows ?? NO_ROWS
  const fold = useFold(rows, 6)
  const edit = (r: LivingRow): void => {
    const l = limits.find((x) => x.id === r.limitId)
    if (l) dialog.openWith(l)
  }
  const has = rows.length > 0

  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className="font-display text-heading text-foreground">
          На життя за {monthName(month)}
        </CardTitle>
        {has && data && (
          <>
            <CardDescription>
              Ліміт на місяць за категоріями. Витрачено {totalsText(data.spent, data.budget)}.
              Регулярні платежі сюди не входять.
            </CardDescription>
            <CardAction>
              <Button variant="subtle" size="xs" onClick={() => dialog.openWith(null)}>
                <Plus /> Додати ліміт
              </Button>
            </CardAction>
          </>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити ліміти" onRetry={query.retry} />
        ) : !data ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : !has ? (
          <CardState
            text="Задайте ліміт на місяць — на продукти, транспорт, розваги — і тут буде видно, скільки вже витрачено."
            action={
              <Button variant="subtle" size="xs" onClick={() => dialog.openWith(null)}>
                <Plus /> Задати ліміт
              </Button>
            }
          />
        ) : (
          <>
            <QuickSpend month={month} rows={rows} />
            <div className="flex flex-col gap-2 px-1">
              <div className="grid grid-cols-1 gap-2 @2xl:grid-cols-2 @5xl:grid-cols-3">
                {fold.shown.map((r) => (
                  <LimitItem
                    key={r.limitId}
                    row={r}
                    onEdit={() => edit(r)}
                    onRemove={() => remove.mutate(r.limitId)}
                  />
                ))}
              </div>
              <FoldButton fold={fold} />
            </div>
          </>
        )}
      </CardContent>
      <LivingLimitDialog
        key={dialog.key}
        open={dialog.open}
        onOpenChange={dialog.setOpen}
        limit={dialog.editing}
      />
    </Card>
  )
})
