import { useId, useState, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import {
  subscriptionInputSchema,
  type ExpenseInputCategory,
  type Subscription,
  type SubscriptionPeriod
} from '@shared/domain/finance'
import { useApiMutation } from '@/api/query'
import { isLikelyUrl, limitsOf, rangesOf, requiredOf, URL_ERROR } from '@/lib/form/limits'
import { afterPress } from '@/lib/motion/after-press'
import { normalizeUrl } from '@/lib/platform/open-url'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { FormDialog } from '@/components/common/form/form-dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { CategorySelect } from '../../category-select'
import { MONTH_NAMES, monthRange } from '@/lib/format/month'

const SUB_L = limitsOf(subscriptionInputSchema)
const SUB_R = rangesOf(subscriptionInputSchema)
const SUB_REQ = requiredOf(subscriptionInputSchema)

export function SubscriptionDialog({
  open,
  onOpenChange,
  subscription,
  month,
  prefill,
  payerChoice,
  onSaved
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  subscription?: Subscription | null
  /** Month the list is showing: a new payment starts from it, not from the beginning of time. */
  month: string
  /** A new one made from somewhere else (an access's «+ Оплата»): its name and link. */
  prefill?: { title?: string; url?: string }
  /** «Хто платить: Я / Клієнт» on top — the access's payment, where a client often pays. */
  payerChoice?: boolean
  /** After it was saved (the access links the new subscription). */
  onSaved?: (subscription: Subscription) => void | Promise<unknown>
}): ReactElement {
  const s = subscription
  const id = useId()
  const fields = useInvalidFields()
  const [title, setTitle] = useState(s?.title ?? prefill?.title ?? '')
  const [titleTouched, setTitleTouched] = useState(false)
  const [amount, setAmount] = useState<number | null>(s?.amount ?? null)
  const [amountTouched, setAmountTouched] = useState(false)
  const [currency, setCurrency] = useState<Currency>(s?.currency ?? 'USD')
  const [period, setPeriod] = useState<SubscriptionPeriod>(s?.period ?? 'monthly')
  const [billingDay, setBillingDay] = useState<number | null>(s?.billingDay ?? new Date().getDate())
  // A yearly one added while a month is shown bills in that month, so it appears in that list at once.
  const [billingMonth, setBillingMonth] = useState(
    String(s?.billingMonth ?? Number(month.slice(5)) - 1)
  )
  const [category, setCategory] = useState<ExpenseInputCategory>(s?.category ?? 'subscription')
  const [url, setUrl] = useState(s?.url ?? prefill?.url ?? '')
  const [note, setNote] = useState(s?.note ?? '')
  const [active, setActive] = useState(s?.active ?? true)
  const [ownExpense, setOwnExpense] = useState(s?.ownExpense ?? true)
  const [essential, setEssential] = useState(s?.essential ?? true)
  const create = useApiMutation('finance', 'createSubscription', {
    successMessage: 'Платіж додано'
  })
  const update = useApiMutation('finance', 'updateSubscription', {
    successMessage: 'Платіж збережено'
  })

  const payload = {
    title: title.trim(),
    amount: amount ?? 0,
    currency,
    period,
    billingDay: billingDay ?? 1,
    billingMonth: Number(billingMonth),
    category,
    url: normalizeUrl(url),
    note,
    active,
    ownExpense,
    essential
  }
  const titleMissing = titleTouched && !payload.title

  const categoryField = (
    <Field label="Категорія" htmlFor={`${id}-category`}>
      <CategorySelect id={`${id}-category`} value={category} onChange={setCategory} />
    </Field>
  )

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={s ? 'Регулярний платіж' : 'Новий регулярний платіж'}
      description={
        period === 'yearly'
          ? 'Річний платіж: у місяць списання він з’явиться в списку, і його можна позначити оплаченим.'
          : 'Регулярний платіж: щомісяця він з’явиться в списку, і його можна позначити оплаченим.'
      }
      submitLabel={s ? 'Зберегти' : 'Додати платіж'}
      invalid={
        !payload.title ||
        !(payload.amount > 0) ||
        billingDay === null ||
        !isLikelyUrl(url) ||
        fields.invalid
      }
      pending={create.isPending || update.isPending}
      values={s ? payload : undefined}
      onSubmit={async () => {
        // startedAt only on create: a patch without it keeps the stored value (patchOf).
        const saved = s
          ? await update.mutateAsync({ id: s.id, patch: payload })
          : await create.mutateAsync({ ...payload, startedAt: monthRange(month)[0] })
        await onSaved?.(saved)
        onOpenChange(false)
      }}
    >
      {payerChoice && (
        <Field label="Хто платить">
          <Segmented
            className="w-fit"
            value={ownExpense ? 'me' : 'client'}
            onChange={(v) => setOwnExpense(v === 'me')}
            options={[
              { value: 'me', label: 'Я' },
              { value: 'client', label: 'Клієнт' }
            ]}
          />
        </Field>
      )}
      <Field
        label="Назва"
        required={SUB_REQ.title}
        htmlFor={`${id}-title`}
        error={titleMissing ? 'Вкажіть назву' : undefined}
      >
        <Input
          id={`${id}-title`}
          autoFocus
          value={title}
          maxLength={SUB_L.title}
          aria-invalid={titleMissing || undefined}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={(e) => afterPress(() => setTitleTouched(true), e.currentTarget)}
          placeholder="Оренда, телефон, Claude Max…"
        />
      </Field>
      <div className="grid grid-cols-[1fr_120px] items-start gap-3">
        <NumberField
          id={`${id}-amount`}
          label="Сума"
          required={SUB_REQ.amount}
          live
          {...SUB_R.amount}
          value={amount}
          onCommit={(v) => {
            setAmount(v)
            afterPress(() => setAmountTouched(true), document.getElementById(`${id}-amount`))
          }}
          onValidityChange={fields.report('amount')}
          error={amountTouched && !(payload.amount > 0) ? 'Вкажіть суму більше 0' : undefined}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={currency} onChange={setCurrency} />
        </Field>
      </div>
      <Field label="Як часто">
        <Segmented
          className="w-fit"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'monthly', label: 'Щомісяця' },
            { value: 'yearly', label: 'Раз на рік' }
          ]}
        />
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <NumberField
          id={`${id}-day`}
          label="День списання"
          integer
          live
          {...SUB_R.billingDay}
          value={billingDay}
          onCommit={setBillingDay}
          onValidityChange={fields.report('billingDay')}
          error={billingDay === null ? 'Вкажіть день місяця' : undefined}
        />
        {period === 'yearly' ? (
          <Field label="Місяць" htmlFor={`${id}-month`}>
            <Select value={billingMonth} onValueChange={setBillingMonth}>
              <SelectTrigger id={`${id}-month`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MONTH_NAMES.map((m, i) => (
                  <SelectItem key={m} value={String(i)}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          categoryField
        )}
      </div>
      {period === 'yearly' && categoryField}
      <Field
        label="Посилання (необов’язково)"
        htmlFor={`${id}-url`}
        error={isLikelyUrl(url) ? undefined : URL_ERROR}
      >
        <Input
          id={`${id}-url`}
          type="url"
          value={url}
          maxLength={SUB_L.url}
          aria-invalid={!isLikelyUrl(url) || undefined}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
        />
      </Field>
      <Field
        label="Нотатка (необов’язково)"
        htmlFor={`${id}-note`}
        count={{ length: note.length, max: SUB_L.note }}
      >
        <Textarea
          id={`${id}-note`}
          value={note}
          maxLength={SUB_L.note}
          onChange={(e) => setNote(e.target.value)}
          className="min-h-14"
        />
      </Field>
      <div className="flex items-start gap-3">
        <Switch
          id={`${id}-own`}
          checked={ownExpense}
          onCheckedChange={setOwnExpense}
          aria-describedby={`${id}-own-hint`}
        />
        <div className="flex flex-col gap-0.5">
          <Label htmlFor={`${id}-own`} className="text-body text-foreground">
            Враховувати в моїх витратах
          </Label>
          <p id={`${id}-own-hint`} className="text-caption text-muted-foreground">
            Вимкніть, якщо платить клієнт: платіж лишиться в списку й календарі, але не в сумах.
          </p>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <Switch
          id={`${id}-essential`}
          checked={essential}
          onCheckedChange={setEssential}
          aria-describedby={`${id}-essential-hint`}
        />
        <div className="flex flex-col gap-0.5">
          <Label htmlFor={`${id}-essential`} className="text-body text-foreground">
            Обов’язковий
          </Label>
          <p id={`${id}-essential-hint`} className="text-caption text-muted-foreground">
            Оренда, комуналка, телефон. Вимкніть для того, без чого можна обійтися, — його буде
            видно як «можна скоротити».
          </p>
        </div>
      </div>
      {/* Only when editing: a new one switched off would vanish from the list right after «додано». */}
      {s && (
        <div className="flex items-center gap-3">
          <Switch id={`${id}-active`} checked={active} onCheckedChange={setActive} />
          <Label htmlFor={`${id}-active`} className="text-body text-foreground">
            Активний — показувати в списку місяця
          </Label>
        </div>
      )}
    </FormDialog>
  )
}
