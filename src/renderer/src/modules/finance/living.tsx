import { useId, useMemo, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import {
  expenseInputSchema,
  type LivingLimit,
  type LivingRow
} from '@shared/domain/finance'
import { KEEP_PERIOD, useApi, useApiMutation, useInPlaceApi } from '@/lib/query'
import { MAX } from '@shared/domain/limits'
import { LoadError } from '@/features/route-error'
import { fmtMoney } from '@/lib/format'
import { rangesOf } from '@/lib/limits'
import { moneyEntries } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useFold } from '@/hooks/use-fold'
import { useFormGate } from '@/hooks/use-form-gate'
import { Field } from '@/components/common/page'
import { NumberField } from '@/components/common/number-field'
import { ProgressLine } from '@/components/common/progress-line'
import { FoldButton } from '@/components/common/fold-button'
import { Confirm } from '@/components/common/confirm'
import { IconAction } from '@/components/common/icon-action'
import { SubmitButton } from '@/components/common/submit-button'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Input } from '@/components/ui/input'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Item, ItemActions, ItemContent, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { CardState } from './parts'
import { Choice } from '@/components/common/choice'
import { LivingLimitDialog } from './living-limit-dialog'
import { CATEGORY_LABEL } from './money'
import { defaultDayIn, monthName } from './month'
import { financeRowMenu } from './menu'
import { useEditDialog } from './use-edit-dialog'

const AMOUNT_RANGE = rangesOf(expenseInputSchema).amount
const NO_ROWS: LivingRow[] = []

const removeText = (r: LivingRow): string =>
  `Ліміт «${CATEGORY_LABEL[r.category]}» у ${r.currency} буде видалено. Записані витрати залишаться.`

/** «Витрачено X з Y»; over the limit the full bar turns warn (the caption already shows X > Y). */
function LimitProgress({ row: r }: { row: LivingRow }): ReactElement {
  return (
    <ProgressLine
      continuous
      value={r.spent}
      total={r.limit}
      tone={r.spent > r.limit ? 'warn' : 'lime'}
      label={`Витрачено ${fmtMoney(r.spent, r.currency)} з ${fmtMoney(r.limit, r.currency)}`}
      wrapLabel
    />
  )
}

/** The category name, and «понад ліміт» by how much — a badge next to it, so a narrow tile never cuts it. */
function LimitTitle({ row: r, className }: { row: LivingRow; className?: string }): ReactElement {
  const label = CATEGORY_LABEL[r.category]
  const over = r.spent - r.limit
  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      <span className="truncate text-body font-medium" title={label}>
        {label}
      </span>
      {over > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="warn"
              tabIndex={0}
              aria-label={`Понад ліміт на ${fmtMoney(over, r.currency)}`}
            >
              +{fmtMoney(over, r.currency)}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>Понад ліміт на {fmtMoney(over, r.currency)}</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

/** Spending in a currency without its own limit: next to the row, never converted. */
function OtherCurrencies({ row }: { row: LivingRow }): ReactElement | null {
  const entries = moneyEntries(row.otherCurrencies)
  if (!entries.length) return null
  return (
    <p className="text-caption text-muted-foreground">
      Ще {entries.map(([c, v]) => fmtMoney(v, c)).join(' · ')} — без ліміту в цій валюті
    </p>
  )
}

function LimitItem({
  row: r,
  onEdit,
  onRemove
}: {
  row: LivingRow
  onEdit: () => void
  onRemove: () => void
}): ReactElement {
  const label = CATEGORY_LABEL[r.category]
  return (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={{ title: label }}
      ctx={{
        onEdit,
        onRemove,
        removeConfirm: {
          title: `Видалити ліміт «${label}»?`,
          description: removeText(r),
          confirmLabel: 'Видалити'
        }
      }}
    >
      <Item
        variant="muted"
        size="sm"
        className="items-start"
        data-over={r.spent > r.limit || undefined}
      >
        <ItemContent className="min-w-0 gap-2">
          <ItemTitle className="w-full">
            <LimitTitle row={r} className="w-full" />
          </ItemTitle>
          <LimitProgress row={r} />
          <OtherCurrencies row={r} />
        </ItemContent>
        <ItemActions className="-mt-1 -mr-1">
          <IconAction label={`Змінити ліміт «${label}»`} onClick={onEdit}>
            <Pencil />
          </IconAction>
          <Confirm
            title={`Видалити ліміт «${label}»?`}
            description={removeText(r)}
            onConfirm={onRemove}
          >
            <IconAction
              label={`Видалити ліміт «${label}»`}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </IconAction>
          </Confirm>
        </ItemActions>
      </Item>
    </RecordMenu>
  )
}

/**
 * Quick purchase: amount + category (only the limited ones), the name is optional — the category name by default.
 * Enter saves an ordinary expense in the limit's currency; amount and name clear, the category stays.
 */
function QuickSpend({ month, rows }: { month: string; rows: readonly LivingRow[] }): ReactElement {
  const id = useId()
  // One option per limit: a category limited in UAH and in USD offers both («Продукти · USD»).
  const options = useMemo(() => {
    const twice = new Set(
      rows
        .filter((r, i) => rows.findIndex((x) => x.category === r.category) !== i)
        .map((r) => r.category)
    )
    return rows.map((r) => ({
      value: r.limitId,
      label: twice.has(r.category)
        ? `${CATEGORY_LABEL[r.category]} · ${r.currency}`
        : CATEGORY_LABEL[r.category]
    }))
  }, [rows])
  const [picked, setPicked] = useState<string | null>(null)
  const limit = rows.find((r) => r.limitId === picked) ?? rows[0]
  const { category, currency } = limit
  const [amount, setAmount] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  // A remount of the amount field clears it after a save (NumberField keeps its own text while focused).
  const [round, setRound] = useState(0)
  const create = useApiMutation('finance', 'createExpense', { successMessage: 'Витрату записано' })
  const { attach, reason, submit } = useFormGate()
  const zero = amount !== null && amount <= 0
  return (
    <form
      ref={attach}
      aria-label="Записати витрату на життя"
      className="flex flex-wrap items-end gap-3 px-3"
      onSubmit={(e) =>
        submit(e, () => {
          if (create.isPending || amount === null || amount <= 0) return
          create.mutate(
            {
              title: title.trim() || CATEGORY_LABEL[category],
              amount,
              currency,
              category,
              at: defaultDayIn(month)
            },
            {
              onSuccess: () => {
                setAmount(null)
                setTitle('')
                setRound((n) => n + 1)
              }
            }
          )
        })
      }
    >
      <div className="w-36">
        <NumberField
          key={round}
          id={`${id}-amount`}
          label="Сума"
          unit={currency}
          required
          live
          {...AMOUNT_RANGE}
          value={amount}
          onCommit={setAmount}
          error={zero ? 'Більше 0' : undefined}
        />
      </div>
      <Field label="Категорія" htmlFor={`${id}-category`} className="w-44">
        <Choice
          id={`${id}-category`}
          value={limit.limitId}
          onChange={(v) => v && setPicked(v)}
          options={options}
        />
      </Field>
      <Field label="На що (необов’язково)" htmlFor={`${id}-title`} className="min-w-40 flex-1">
        <Input
          id={`${id}-title`}
          value={title}
          maxLength={MAX.title}
          placeholder={CATEGORY_LABEL[category]}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <SubmitButton
        variant="subtle"
        reason={reason ?? (zero ? 'Сума має бути більше 0' : undefined)}
        disabled={create.isPending || zero}
      >
        <Plus /> Записати
      </SubmitButton>
    </form>
  )
}

/** Sum over the limits per currency: «Витрачено 9 700 ₴ з 28 000 ₴ · 30 $ з 100 $». */
function totalsText(
  spent: Record<string, number | undefined>,
  budget: Record<string, number | undefined>
): string {
  return Object.entries(budget)
    .map(([c, b]) => `${fmtMoney(spent[c] ?? 0, c)} з ${fmtMoney(b ?? 0, c)}`)
    .join(' · ')
}

/** «На життя» on Витрати: a limit per category, the month's spending against it, a quick entry. */
export function LivingSection({ month }: { month: string }): ReactElement {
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
              Витрачено {totalsText(data.spent, data.budget)}. Регулярні платежі сюди не входять.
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
}

/** How far a row is through its limit: the overview shows the fullest first. */
const share = (r: LivingRow): number => (r.limit > 0 ? r.spent / r.limit : 0)

/**
 * The overview's compact «На життя»: the fullest limits (over-limit first), a link to all of them. Nothing at all
 * while no limit is set — the overview doesn't push a feature nobody uses; Витрати offers it.
 */
export function LivingOverview({
  month,
  className
}: {
  month: string
  className?: string
}): ReactElement | null {
  const navigate = useNavigate()
  const { data } = useApi('finance', 'living', { month }, KEEP_PERIOD)
  const top = useMemo(
    () => [...(data?.rows ?? NO_ROWS)].sort((a, b) => share(b) - share(a)).slice(0, 6),
    [data]
  )
  if (!data || data.rows.length === 0) return null
  const rest = data.rows.length - top.length
  return (
    <Card className={cn('@container', className)}>
      <CardHeader>
        <CardTitle>На життя за {monthName(month)}</CardTitle>
        <CardDescription>Витрачено {totalsText(data.spent, data.budget)}</CardDescription>
        <CardAction>
          <Button
            variant="subtle"
            size="xs"
            onClick={() => navigate(`/finance/expenses?month=${month}`)}
          >
            {rest > 0 ? `Усі ліміти · ще ${rest}` : 'Усі ліміти'}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 @xl:grid-cols-2 @4xl:grid-cols-3">
          {top.map((r) => (
            <div key={r.limitId} className="flex min-w-0 flex-col gap-1.5">
              <LimitTitle row={r} />
              <LimitProgress row={r} />
              <OtherCurrencies row={r} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
