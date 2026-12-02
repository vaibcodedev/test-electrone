import { useId, useMemo, useState, type ReactElement } from 'react'
import { ArrowDownLeft, ChevronDown, Pencil, PiggyBank, Trash2 } from 'lucide-react'
import { dayStart } from '@shared/domain/debts'
import {
  addMonths,
  monthOf,
  planContributionInputSchema,
  type Plan,
  type PlanContext,
  type PlanContribution,
  type PlanRepayment
} from '@shared/domain/plans'
import type { Currency } from '@shared/domain/crm'
import type { PlanForecast, PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation, useInPlaceApi } from '@/lib/query'
import { limitsOf, rangesOf } from '@/lib/limits'
import { fmtDay } from '@/lib/format'
import { useFold } from '@/hooks/use-fold'
import { Field } from '@/components/common/page'
import { FormDialog } from '@/components/common/form-dialog'
import { NumberField } from '@/components/common/number-field'
import { useInvalidFields } from '@/components/common/use-invalid-fields'
import { DatePicker } from '@/components/common/date-picker'
import { CurrencySelect } from '@/components/common/currency-select'
import { SectionLabel } from '@/components/common/section-label'
import { EditableScope } from '@/components/common/detail-mode-context'
import { ProgressLine } from '@/components/common/progress-line'
import { IconAction } from '@/components/common/icon-action'
import { Confirm } from '@/components/common/confirm'
import { FoldButton } from '@/components/common/fold-button'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { EntryDialog } from '../debts/entry-dialog'
import { financeRowMenu } from '../menu'
import { useEditDialog } from '../use-edit-dialog'
import { monthLabel } from '../month'
import { CURRENCY_SIGN, money, monthText } from './labels'

const L = limitsOf(planContributionInputSchema)
const R = rangesOf(planContributionInputSchema)
/** History rows shown before «Показати ще». */
const FIRST = 8
const NO_CONTRIBUTIONS: PlanContribution[] = []
const NO_REPAYMENTS: PlanRepayment[] = []

const noonToday = (): number => {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime()
}
const endOfToday = (): number => new Date(new Date().setHours(23, 59, 59, 999)).getTime()

/** One recorded fact: a contribution, or a repayment of one of the plan's debts. */
interface FactRow {
  id: string
  at: number
  amount: number
  currency: Currency
  title: string
  detail: string | null
  /** Before «Уже відкладено» was last stated: already inside that figure. */
  inSaved: boolean
  contribution?: PlanContribution
  repayment?: PlanRepayment
}

/**
 * «Відкласти»: money put aside for the plan — an allocation, not an expense, no balance of «Скільки є зараз» changes.
 * Adding (no `contribution`) or changing one.
 */
function ContributionDialog({
  open,
  onOpenChange,
  plan,
  currency,
  contribution
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  plan: Plan
  currency: Currency
  contribution: PlanContribution | null
}): ReactElement {
  const id = useId()
  const fields = useInvalidFields()
  const [amount, setAmount] = useState<number | null>(contribution?.amount ?? null)
  const [cur, setCur] = useState<Currency>(contribution?.currency ?? currency)
  const [at, setAt] = useState<number>(contribution?.at ?? noonToday())
  const [note, setNote] = useState(contribution?.note ?? '')
  const add = useApiMutation('plans', 'contribute', { successMessage: 'Відкладено' })
  const update = useApiMutation('plans', 'updateContribution', {
    successMessage: 'Внесок збережено'
  })
  const pending = add.isPending || update.isPending
  const future = at > endOfToday()
  const data = { amount, currency: cur, at, note }
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={contribution ? 'Внесок — змінити' : 'Відкласти'}
      description="Скільки відклали на цю ціль. Це не витрата: залишки «Скільки є зараз» не змінюються — план лише рахує ці гроші своїми. З «Грошей на витрати до кінця місяця», вказаних раніше, внесок віднімається: це вже не гроші на решту місяця."
      submitLabel={contribution ? 'Зберегти' : 'Відкласти'}
      invalid={amount === null || !(amount > 0) || future || fields.invalid}
      invalidReason={future ? 'Дата — не пізніше сьогодні' : undefined}
      pending={pending}
      values={contribution ? data : undefined}
      onSubmit={async () => {
        if (pending || amount === null) return
        if (contribution)
          await update.mutateAsync({ id: contribution.id, patch: { ...data, amount } })
        else await add.mutateAsync({ planId: plan.id, ...data, amount })
        onOpenChange(false)
      }}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_120px] items-start gap-3">
        <NumberField
          id={`${id}-amount`}
          label="Сума"
          required
          live
          autoFocus
          {...R.amount}
          unit={CURRENCY_SIGN[cur]}
          value={amount}
          onCommit={setAmount}
          onValidityChange={fields.report('amount')}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={cur} onChange={setCur} />
        </Field>
      </div>
      <Field label="Дата" htmlFor={`${id}-at`}>
        <DatePicker
          id={`${id}-at`}
          value={at}
          clearable={false}
          invalid={future}
          onChange={(v) => v && setAt(v)}
        />
      </Field>
      <Field label="Нотатка (необов’язково)" htmlFor={`${id}-note`}>
        <Input
          id={`${id}-note`}
          value={note}
          maxLength={L.note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormDialog>
  )
}

/**
 * «Внести платіж» from a payoff plan: the debt's own «Внести платіж» form — the repayment lives in its history (Борги),
 * never in a second record. Changing one: the same form with the entry. Opens once the debt and its history are here.
 */
function PaymentDialog({
  debtId,
  entryId,
  open,
  onOpenChange
}: {
  debtId: string
  entryId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement | null {
  const debt = useInPlaceApi('debts', 'get', debtId)
  const history = useInPlaceApi('debts', 'history', debtId)
  if (!debt.data || !history.data) return null
  const entry = entryId ? (history.data.find((h) => h.id === entryId) ?? null) : null
  return (
    <EntryDialog
      open={open}
      onOpenChange={onOpenChange}
      debt={debt.data}
      history={history.data}
      entry={entry}
      kind="repay"
    />
  )
}

function FactLine({
  row,
  onEdit,
  onRemove
}: {
  row: FactRow
  onEdit?: () => void
  onRemove?: () => void
}): ReactElement {
  const remove = row.contribution
    ? {
        title: 'Видалити внесок?',
        description: 'План перерахується без нього. Відновити не можна.',
        confirmLabel: 'Видалити'
      }
    : {
        title: 'Видалити платіж з історії боргу?',
        description: 'Залишок боргу й план перерахуються. Відновити не можна.',
        confirmLabel: 'Видалити'
      }
  const details = [
    row.detail,
    row.inSaved ? 'уже входить в «Уже відкладено» — змінюйте саме поле' : null
  ].filter(Boolean)
  const line = (
    <li className="flex items-start gap-3 rounded-2xl px-3 py-2 hover:bg-(--tile-hover)">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-body font-medium">{row.title}</span>
          <span className="text-caption text-muted-foreground tabular-nums">{fmtDay(row.at)}</span>
        </div>
        {!!details.length && (
          <div className="line-clamp-2 text-caption text-muted-foreground">
            {details.join(' · ')}
          </div>
        )}
      </div>
      <span className="shrink-0 text-body font-medium tabular-nums">
        {money(row.amount, row.currency)}
      </span>
      <div className="flex shrink-0">
        {onEdit && (
          <IconAction label="Змінити" onClick={onEdit}>
            <Pencil />
          </IconAction>
        )}
        {onRemove && (
          <Confirm {...remove} onConfirm={onRemove}>
            <IconAction
              label={row.contribution ? 'Видалити внесок' : 'Видалити платіж'}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </IconAction>
          </Confirm>
        )}
      </div>
    </li>
  )
  // Right click: the row's own actions (a debt in the trash has none).
  return onEdit && onRemove ? (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={{ title: row.title }}
      ctx={{ onEdit, onRemove, removeConfirm: remove }}
    >
      {line}
    </RecordMenu>
  ) : (
    line
  )
}

/** The current month against its plan: the share, what was put aside, what is missing and what it changes. */
function MonthBlock({ r }: { r: PlanResult }): ReactElement | null {
  const m = r.month
  if (!m) return null
  const cur = r.currency
  const left = Math.max(0, m.plan - m.done)
  const next = addMonths(m.month, 1)
  const payoff = r.kind === 'payoff'
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-surface p-4" data-plan-month>
      <ProgressLine
        continuous
        value={Math.min(m.done, m.plan)}
        total={Math.max(m.plan, 1)}
        label={`${monthLabel(m.month)}: ${payoff ? 'внесено' : 'відкладено'} ${money(m.done, cur)} з ≈ ${money(m.plan, cur)}`}
      />
      <p className="text-caption leading-relaxed text-muted-foreground wrap-anywhere">
        {left < 1
          ? 'План цього місяця виконано — більше цього місяця не проситься.'
          : m.behind > 0
            ? `Бракує ${money(m.behind, cur)}: того, що ще надійде цього місяця, не вистачає.${
                r.status === 'fits' && r.nextMonthly !== null
                  ? ` Тому з ${monthText(next)} — ${money(r.nextMonthly, cur)} ${payoff ? 'понад обов’язкові платежі ' : ''}на місяць.`
                  : r.status === 'short'
                    ? ' До терміну вже не встигаєте — варіанти в «Що можна зробити».'
                    : ''
              }`
            : `Ще ${money(left, cur)} до кінця місяця — з того, що ще надійде.${payoff ? ' Обов’язкові платежі — у цій сумі.' : ''}`}
      </p>
    </div>
  )
}

/**
 * «Факт»: this month against the plan, the action that records it, and the history of what was recorded — «Відкласти»
 * for saving, the repayments of its debts for a payoff plan (from any page: a payment in Борги counts the same). Past
 * months show only facts: a past month's plan was never stored and isn't guessed.
 */
export function PlanFact({
  p,
  r,
  f,
  ctx
}: {
  p: Plan
  r: PlanResult
  f: PlanForecast
  ctx: PlanContext
}): ReactElement {
  const payoff = p.kind === 'payoff'
  const contributionDialog = useEditDialog<{ contribution: PlanContribution | null }>()
  const paymentDialog = useEditDialog<{ debtId: string; entryId: string | null }>()
  const removeContribution = useApiMutation('plans', 'removeContribution', {
    successMessage: 'Внесок видалено'
  })
  const removeEntry = useApiMutation('debts', 'removeEntry', { successMessage: 'Платіж видалено' })
  const restate = useApiMutation('plans', 'update', {
    successMessage: '«Уже відкладено» рахується повністю'
  })
  const contributions = ctx.contributions ?? NO_CONTRIBUTIONS
  const repayments = ctx.repayments ?? NO_REPAYMENTS
  const debts = useMemo(
    () => (payoff ? ctx.debts.filter((d) => !p.debtIds || p.debtIds.includes(d.id)) : []),
    [payoff, ctx.debts, p.debtIds]
  )
  const rows = useMemo<FactRow[]>(() => {
    const savedAt = p.savedAt ?? null
    if (!payoff)
      return contributions
        .filter((c) => c.planId === p.id)
        .map((c) => ({
          id: c.id,
          at: c.at,
          amount: c.amount,
          currency: c.currency,
          title: 'Відкладено',
          detail: c.note || null,
          inSaved: savedAt !== null && c.createdAt <= savedAt,
          contribution: c
        }))
        .reverse()
    const mine = p.debtIds ? new Set(p.debtIds) : null
    const since = dayStart(p.createdAt)
    return repayments
      .filter((x) => (!mine || mine.has(x.debtId)) && (x.at >= since || x.createdAt >= p.createdAt))
      .map((x) => ({
        id: x.id,
        at: x.at,
        amount: x.amount,
        currency: x.currency,
        title: `Платіж: ${x.debtTitle}`,
        detail:
          [
            x.charge ? `з них відсотки й комісія ${money(x.charge, x.currency)}` : null,
            x.trashed ? 'борг у кошику' : null
          ]
            .filter(Boolean)
            .join(' · ') || null,
        inSaved: false,
        repayment: x
      }))
      .reverse()
  }, [payoff, contributions, repayments, p.id, p.debtIds, p.createdAt, p.savedAt])
  const fold = useFold(rows, FIRST)
  const months = new Map<string, FactRow[]>()
  for (const row of fold.shown) {
    const m = monthOf(row.at)
    months.set(m, [...(months.get(m) ?? []), row])
  }
  const canRecord = r.status !== 'invalid'

  return (
    <section className="flex flex-col gap-3" aria-label="Факт">
      <SectionLabel>{payoff ? 'Платежі за планом' : 'Відкладено'}</SectionLabel>
      <MonthBlock r={r} />
      {payoff && r.savedSpent > 0 && p.savedAt && (
        <p className="text-caption leading-relaxed text-muted-foreground wrap-anywhere">
          {`«Уже відкладено» ${money(p.saved, r.savedCurrency)} — станом на ${fmtDay(p.savedAt)}. Після цього в борги плану внесено ${money(r.savedSpent, f.base)}: вони рахуються взятими з відкладеного, тож лишилось ${money(r.saved, f.base)}. Якщо платили з інших грошей — `}
          <EditableScope>
            <Button
              variant="link"
              className="text-caption whitespace-normal"
              onClick={() =>
                restate.mutate({
                  id: p.id,
                  patch: { saved: p.saved, savedCurrency: r.savedCurrency }
                })
              }
            >
              {`рахувати ${money(p.saved, r.savedCurrency)} повністю`}
            </Button>
          </EditableScope>
          .
        </p>
      )}
      {canRecord && (
        <EditableScope>
          <div className="flex flex-wrap gap-2">
            {!payoff ? (
              <Button
                variant="soft"
                size="sm"
                onClick={() => contributionDialog.openWith({ contribution: null })}
              >
                <PiggyBank /> Відкласти
              </Button>
            ) : debts.length === 1 ? (
              <Button
                variant="soft"
                size="sm"
                onClick={() => paymentDialog.openWith({ debtId: debts[0].id, entryId: null })}
              >
                <ArrowDownLeft /> Внести платіж
              </Button>
            ) : debts.length > 1 ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="soft" size="sm">
                    <ArrowDownLeft /> Внести платіж <ChevronDown />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuGroup>
                    {debts.map((d) => (
                      <DropdownMenuItem
                        key={d.id}
                        onSelect={() => paymentDialog.openWith({ debtId: d.id, entryId: null })}
                      >
                        <span className="min-w-0 flex-1 truncate">{d.title}</span>
                        <span className="text-caption text-muted-foreground tabular-nums">
                          {money(d.balance, d.currency)}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        </EditableScope>
      )}
      {rows.length === 0 ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          {payoff
            ? 'Платежів у борги плану ще немає. «Внести платіж» записує платіж в історію боргу — так само, як у «Боргах».'
            : 'Внесків ще немає. Відклали гроші на ціль — натисніть «Відкласти»: план порахує, скільки лишилось, і цього місяця не проситиме вже внесене.'}
        </p>
      ) : (
        <EditableScope>
          <div className="flex flex-col gap-2">
            {[...months].map(([m, list]) => (
              <div key={m} className="flex flex-col">
                <span className="px-0 pb-1 text-meta text-muted-foreground">{monthLabel(m)}</span>
                <ul className="-mx-3 flex flex-col">
                  {list.map((row) => (
                    <FactLine
                      key={row.id}
                      row={row}
                      onEdit={
                        // Inside «Уже відкладено»: it is the figure that changes, not the contribution.
                        row.inSaved
                          ? undefined
                          : row.contribution
                            ? () => contributionDialog.openWith({ contribution: row.contribution! })
                            : row.repayment && !row.repayment.trashed
                              ? () =>
                                  paymentDialog.openWith({
                                    debtId: row.repayment!.debtId,
                                    entryId: row.id
                                  })
                              : undefined
                      }
                      onRemove={
                        row.inSaved
                          ? undefined
                          : row.contribution
                            ? () => removeContribution.mutate(row.id)
                            : row.repayment && !row.repayment.trashed
                              ? () => removeEntry.mutate(row.id)
                              : undefined
                      }
                    />
                  ))}
                </ul>
              </div>
            ))}
            <FoldButton fold={fold} />
          </div>
        </EditableScope>
      )}
      {contributionDialog.editing && (
        <ContributionDialog
          key={contributionDialog.key}
          open={contributionDialog.open}
          onOpenChange={contributionDialog.setOpen}
          plan={p}
          currency={r.currency}
          contribution={contributionDialog.editing.contribution}
        />
      )}
      {paymentDialog.editing && (
        <PaymentDialog
          key={paymentDialog.key}
          debtId={paymentDialog.editing.debtId}
          entryId={paymentDialog.editing.entryId}
          open={paymentDialog.open}
          onOpenChange={paymentDialog.setOpen}
        />
      )}
    </section>
  )
}
