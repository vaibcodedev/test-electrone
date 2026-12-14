import { useId, useState, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import {
  incomeInputSchema,
  REGULAR_PERIOD_LABEL,
  type Income,
  type IncomeKind,
  type RegularIncome,
  type RegularPeriod
} from '@shared/domain/finance'
import { useApiMutation } from '@/api/query'
import { limitsOf, rangesOf, requiredOf } from '@/lib/form/limits'
import { afterPress } from '@/lib/motion/after-press'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { DatePicker } from '@/components/common/form/date-picker'
import { FormDialog } from '@/components/common/form/form-dialog'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { IncomeKindSelect } from '../../income-kind-select'
import { PERIOD_OPTIONS } from '../../../model/options'
import { RegularScheduleFields, type RegularScheduleValue } from '../regular-schedule-fields'
import { currentMonth, defaultDayIn, monthRange } from '@/lib/format/month'
import { useBaseEstimate } from '../../../hooks/use-base-estimate'
import { useBaseCurrency } from '../../../hooks/use-base-currency'
import { FieldRow } from '@/components/common/form/field-row'

const INC_L = limitsOf(incomeInputSchema)
const INC_R = rangesOf(incomeInputSchema)
const INC_REQ = requiredOf(incomeInputSchema)

export type IncomeMode = 'once' | 'regular'

const DEFAULT_KIND: Record<IncomeMode, IncomeKind> = { once: 'other', regular: 'salary' }

/** What the dialog says a regular income does, by its period. */
const EXPECTED: Record<RegularPeriod, string> = {
  month: 'Очікується щомісяця',
  week: 'Очікується щотижня або раз на кілька тижнів',
  day: 'Очікується щодня'
}

/**
 * «Додати дохід»: one-off (a date) or regular — monthly (a day of month), weekly (a weekday, every 1–4 weeks) or daily
 * (Mon–Fri only if asked), from a start date. One switch on top while creating; editing a regular template switches
 * only its period, editing an income has none.
 */
export function IncomeDialog({
  open,
  onOpenChange,
  month,
  income,
  regular,
  initialMode = 'once'
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Month the page shows: the default date of a new income and the start of a new regular one. */
  month: string
  income?: Income | null
  regular?: RegularIncome | null
  initialMode?: IncomeMode
}): ReactElement {
  const editing = income ?? regular ?? null
  const id = useId()
  const fields = useInvalidFields()
  const [mode, setMode] = useState<IncomeMode>(regular ? 'regular' : income ? 'once' : initialMode)
  const [title, setTitle] = useState(editing?.title ?? '')
  const [titleTouched, setTitleTouched] = useState(false)
  const [amount, setAmount] = useState<number | null>(editing?.amount ?? null)
  const [amountTouched, setAmountTouched] = useState(false)
  const [currency, setCurrency] = useState<Currency>(useBaseCurrency(editing?.currency))
  const [kind, setKind] = useState<IncomeKind>(editing?.kind ?? DEFAULT_KIND[mode])
  const [kindTouched, setKindTouched] = useState(!!editing)
  const [at, setAt] = useState<number | null>(income?.at ?? defaultDayIn(month))
  // In a foreign currency: what it is in the base currency of the sums.
  const estimate = useBaseEstimate(amount, currency, at, 'sell')
  // A new monthly one starts with the shown month (a payday earlier this month is still expected); a weekly or daily one
  // added this month starts today — otherwise every day already gone would be «не позначено» at once.
  const defaultStart = (period: RegularPeriod): number => {
    if (period === 'month' || month !== currentMonth()) return monthRange(month)[0]
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  }
  const [schedule, setSchedule] = useState<RegularScheduleValue>(() => ({
    period: regular?.period ?? 'month',
    day: regular?.day ?? new Date(defaultDayIn(month)).getDate(),
    weekday: regular?.weekday ?? new Date(defaultDayIn(month)).getDay(),
    everyWeeks: regular?.everyWeeks ?? 1,
    weekdaysOnly: regular?.weekdaysOnly ?? false,
    startedAt: regular ? regular.startedAt : monthRange(month)[0]
  }))
  const { day, ...when } = schedule
  const [active, setActive] = useState(regular?.active ?? true)
  const [note, setNote] = useState(editing?.note ?? '')

  const createIncome = useApiMutation('finance', 'createIncome', { successMessage: 'Дохід додано' })
  const updateIncome = useApiMutation('finance', 'updateIncome', {
    successMessage: 'Дохід збережено'
  })
  const createRegular = useApiMutation('finance', 'createRegularIncome', {
    successMessage: 'Регулярний дохід додано'
  })
  const updateRegular = useApiMutation('finance', 'updateRegularIncome', {
    successMessage: 'Регулярний дохід збережено'
  })

  const base = { title: title.trim(), amount: amount ?? 0, currency, kind }
  const payload =
    mode === 'once'
      ? { ...base, at: at ?? defaultDayIn(month), note }
      : { ...base, ...when, day: day ?? 1, active, note }
  const titleMissing = titleTouched && !base.title
  const pending =
    createIncome.isPending ||
    updateIncome.isPending ||
    createRegular.isPending ||
    updateRegular.isPending

  const switchMode = (next: 'once' | RegularPeriod): void => {
    const nextMode: IncomeMode = next === 'once' ? 'once' : 'regular'
    setMode(nextMode)
    // The start follows the period until the person picks one.
    if (next !== 'once')
      setSchedule((s) => ({
        ...s,
        period: next,
        startedAt:
          !regular && s.startedAt === defaultStart(s.period) ? defaultStart(next) : s.startedAt
      }))
    // A kind picked by hand stays; the default follows the switch (salary is what usually comes regularly).
    if (!kindTouched) setKind(DEFAULT_KIND[nextMode])
  }
  // Creating: one-off or a period; a regular template: its period only; an income: none.
  const frequency = income
    ? null
    : regular
      ? PERIOD_OPTIONS
      : [{ value: 'once' as const, label: 'Разово' }, ...PERIOD_OPTIONS]

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={
        regular
          ? 'Регулярний дохід'
          : income
            ? 'Дохід'
            : mode === 'regular'
              ? 'Новий регулярний дохід'
              : 'Новий дохід'
      }
      description={
        mode === 'regular'
          ? `${EXPECTED[schedule.period]}. У доходи потрапляє, коли ви позначите «Отримано» — суму тоді можна уточнити.`
          : 'Будь-які гроші, крім оплат за контрактами: зарплата, підробіток, подарунок, продаж.'
      }
      submitLabel={editing ? 'Зберегти' : 'Додати дохід'}
      invalid={
        !base.title ||
        !(base.amount > 0) ||
        (mode === 'regular' && schedule.period === 'month' && day === null) ||
        fields.invalid
      }
      pending={pending}
      values={editing ? payload : undefined}
      onSubmit={async () => {
        if (mode === 'once') {
          const data = { ...base, at: at ?? defaultDayIn(month), note }
          if (income) await updateIncome.mutateAsync({ id: income.id, patch: data })
          else await createIncome.mutateAsync(data)
        } else {
          const data = { ...base, ...when, day: day ?? 1, note }
          if (regular)
            await updateRegular.mutateAsync({ id: regular.id, patch: { ...data, active } })
          else await createRegular.mutateAsync(data)
        }
        onOpenChange(false)
      }}
    >
      {frequency && (
        <Field label="Як часто">
          <Segmented<'once' | RegularPeriod>
            className="w-fit"
            label="Як часто"
            value={mode === 'once' ? 'once' : schedule.period}
            onChange={switchMode}
            options={frequency}
          />
        </Field>
      )}
      <Field
        label="Назва"
        required={INC_REQ.title}
        htmlFor={`${id}-title`}
        error={titleMissing ? 'Вкажіть назву' : undefined}
      >
        <Input
          id={`${id}-title`}
          autoFocus
          value={title}
          maxLength={INC_L.title}
          aria-invalid={titleMissing || undefined}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={(e) => afterPress(() => setTitleTouched(true), e.currentTarget)}
          placeholder={
            mode === 'regular'
              ? 'Напр.: зарплата, аванс, стипендія'
              : 'Напр.: продаж велосипеда, подарунок'
          }
        />
      </Field>
      <FieldRow columns="money">
        <NumberField
          id={`${id}-amount`}
          label="Сума"
          required={INC_REQ.amount}
          live
          {...INC_R.amount}
          currency={currency}
          value={amount}
          onCommit={(v) => {
            setAmount(v)
            afterPress(() => setAmountTouched(true), document.getElementById(`${id}-amount`))
          }}
          onValidityChange={fields.report('amount')}
          error={amountTouched && !(base.amount > 0) ? 'Вкажіть суму більше 0' : undefined}
          hint={estimate}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={currency} onChange={setCurrency} />
        </Field>
      </FieldRow>
      {/* A regular income has no date here: «Вид» alone takes the row instead of leaving half of it empty. */}
      <FieldRow>
        <Field label="Вид" htmlFor={`${id}-kind`}>
          <IncomeKindSelect
            id={`${id}-kind`}
            value={kind}
            onChange={(k) => {
              setKind(k)
              setKindTouched(true)
            }}
          />
        </Field>
        {mode === 'once' && (
          <Field label="Дата" htmlFor={`${id}-at`}>
            <DatePicker id={`${id}-at`} value={at} onChange={setAt} clearable={false} />
          </Field>
        )}
      </FieldRow>
      {mode === 'regular' && (
        <RegularScheduleFields
          id={id}
          value={schedule}
          onChange={(patch) => setSchedule((s) => ({ ...s, ...patch }))}
        />
      )}
      <Field
        label="Нотатка"
        optional
        htmlFor={`${id}-note`}
        count={{ length: note.length, max: INC_L.note }}
      >
        <Textarea
          id={`${id}-note`}
          value={note}
          maxLength={INC_L.note}
          onChange={(e) => setNote(e.target.value)}
          className="min-h-14"
        />
      </Field>
      {/* Only when editing: a new one switched off would vanish from the month right after «додано». */}
      {regular && (
        <div className="flex items-center gap-3">
          <Switch id={`${id}-active`} checked={active} onCheckedChange={setActive} />
          <Label htmlFor={`${id}-active`} className="text-body text-foreground">
            Активний — очікувати {REGULAR_PERIOD_LABEL[schedule.period].toLowerCase()}
          </Label>
        </div>
      )}
    </FormDialog>
  )
}
