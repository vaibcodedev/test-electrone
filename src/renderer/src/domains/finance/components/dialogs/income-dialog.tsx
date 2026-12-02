import { useId, useState, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import {
  incomeInputSchema,
  regularIncomeInputSchema,
  type Income,
  type IncomeKind,
  type RegularIncome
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
import { IncomeKindSelect } from '../income-kind-select'
import { defaultDayIn, monthRange } from '@/lib/format/month'

const INC_L = limitsOf(incomeInputSchema)
const INC_R = rangesOf(incomeInputSchema)
const INC_REQ = requiredOf(incomeInputSchema)
const REG_R = rangesOf(regularIncomeInputSchema)

export type IncomeMode = 'once' | 'regular'

const DEFAULT_KIND: Record<IncomeMode, IncomeKind> = { once: 'other', regular: 'salary' }

/**
 * «Додати дохід»: one-off (a date) or monthly (a day of month, from a start date) — the switch on top only while
 * creating. Editing opens the record's own kind: an income or a regular template.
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
  const [currency, setCurrency] = useState<Currency>(editing?.currency ?? 'UAH')
  const [kind, setKind] = useState<IncomeKind>(editing?.kind ?? DEFAULT_KIND[mode])
  const [kindTouched, setKindTouched] = useState(!!editing)
  const [at, setAt] = useState<number | null>(income?.at ?? defaultDayIn(month))
  const [day, setDay] = useState<number | null>(
    regular?.day ?? new Date(defaultDayIn(month)).getDate()
  )
  const [startedAt, setStartedAt] = useState<number | null>(
    // From the start of the shown month, as a new regular payment: a payday earlier this month is still expected.
    regular ? regular.startedAt : monthRange(month)[0]
  )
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
      : { ...base, day: day ?? 1, startedAt, active, note }
  const titleMissing = titleTouched && !base.title
  const pending =
    createIncome.isPending ||
    updateIncome.isPending ||
    createRegular.isPending ||
    updateRegular.isPending

  const switchMode = (next: IncomeMode): void => {
    setMode(next)
    // A kind picked by hand stays; the default follows the switch (salary is what usually comes monthly).
    if (!kindTouched) setKind(DEFAULT_KIND[next])
  }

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
          ? 'Очікується щомісяця. У доходи потрапляє, коли ви позначите «Отримано» — суму тоді можна уточнити.'
          : 'Будь-які гроші, крім оплат за контрактами: зарплата, підробіток, подарунок, продаж.'
      }
      submitLabel={editing ? 'Зберегти' : 'Додати дохід'}
      invalid={
        !base.title || !(base.amount > 0) || (mode === 'regular' && day === null) || fields.invalid
      }
      pending={pending}
      values={editing ? payload : undefined}
      onSubmit={async () => {
        if (mode === 'once') {
          const data = { ...base, at: at ?? defaultDayIn(month), note }
          if (income) await updateIncome.mutateAsync({ id: income.id, patch: data })
          else await createIncome.mutateAsync(data)
        } else {
          const data = { ...base, day: day ?? 1, startedAt, note }
          if (regular)
            await updateRegular.mutateAsync({ id: regular.id, patch: { ...data, active } })
          else await createRegular.mutateAsync(data)
        }
        onOpenChange(false)
      }}
    >
      {!editing && (
        <Field label="Як часто">
          <Segmented
            className="w-fit"
            label="Як часто"
            value={mode}
            onChange={switchMode}
            options={[
              { value: 'once', label: 'Разово' },
              { value: 'regular', label: 'Щомісяця' }
            ]}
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
            mode === 'regular' ? 'Зарплата, аванс, стипендія…' : 'Продаж велосипеда, подарунок…'
          }
        />
      </Field>
      <div className="grid grid-cols-[1fr_120px] items-start gap-3">
        <NumberField
          id={`${id}-amount`}
          label="Сума"
          required={INC_REQ.amount}
          live
          {...INC_R.amount}
          value={amount}
          onCommit={(v) => {
            setAmount(v)
            afterPress(() => setAmountTouched(true), document.getElementById(`${id}-amount`))
          }}
          onValidityChange={fields.report('amount')}
          error={amountTouched && !(base.amount > 0) ? 'Вкажіть суму більше 0' : undefined}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={currency} onChange={setCurrency} />
        </Field>
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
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
        {mode === 'once' ? (
          <Field label="Дата" htmlFor={`${id}-at`}>
            <DatePicker id={`${id}-at`} value={at} onChange={setAt} clearable={false} />
          </Field>
        ) : (
          <NumberField
            id={`${id}-day`}
            label="День надходження"
            integer
            live
            {...REG_R.day}
            value={day}
            onCommit={setDay}
            onValidityChange={fields.report('day')}
            error={day === null ? 'Вкажіть день місяця' : undefined}
          />
        )}
      </div>
      {mode === 'regular' && (
        <Field label="Починаючи з" htmlFor={`${id}-start`}>
          <DatePicker
            id={`${id}-start`}
            value={startedAt}
            onChange={setStartedAt}
            placeholder="Від початку"
          />
        </Field>
      )}
      <Field
        label="Нотатка (необов’язково)"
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
            Активний — очікувати щомісяця
          </Label>
        </div>
      )}
    </FormDialog>
  )
}
