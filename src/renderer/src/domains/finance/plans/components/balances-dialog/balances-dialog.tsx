import { useId, useState, type ReactElement } from 'react'
import { Trash2 } from 'lucide-react'
import type { Currency } from '@shared/domain/crm'
import { cashBalanceInputSchema, type CashBalance } from '@shared/domain/plans'
import { useApi, useApiMutation } from '@/api/query'
import { limitsOf, rangesOf, requiredOf } from '@/lib/form/limits'
import { fmtDay } from '@/lib/format/format'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { Field } from '@/components/common/form/field'
import { NumberField } from '@/components/common/form/number-field'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { IconAction } from '@/components/common/actions/icon-action'
import { Confirm } from '@/components/common/feedback/confirm'
import { SubmitButton } from '@/components/common/form/submit-button'
import { FormAttemptContext } from '@/hooks/form/use-field-control'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { money } from '../../model/labels'
import { CURRENCY_SIGN } from '@/lib/format/money'

const L = limitsOf(cashBalanceInputSchema)
const R = rangesOf(cashBalanceInputSchema)
const REQ = requiredOf(cashBalanceInputSchema)
const NO_BALANCES: CashBalance[] = []

/** One balance: the amount changes in place (saved on blur / Enter), the date says when it was last set. */
function BalanceRow({ b }: { b: CashBalance }): ReactElement {
  const update = useApiMutation('plans', 'updateBalance', { successMessage: 'Залишок оновлено' })
  const remove = useApiMutation('plans', 'removeBalance', { successMessage: 'Залишок видалено' })
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_9rem_auto] items-center gap-3 rounded-2xl bg-surface px-4 py-2.5">
      <div className="min-w-0">
        <div className="truncate text-body font-medium" title={b.name}>
          {b.name}
        </div>
        <div className="text-meta text-muted-foreground">оновлено {fmtDay(b.updatedAt)}</div>
      </div>
      <NumberField
        label={`Сума: ${b.name}`}
        className="[&_[data-slot=field-label]]:sr-only"
        {...R.amount}
        unit={CURRENCY_SIGN[b.currency]}
        value={b.amount}
        onCommit={(amount) => amount !== null && update.mutate({ id: b.id, patch: { amount } })}
      />
      <Confirm
        title="Видалити залишок?"
        description={`«${b.name}» зникне зі списку. Відновити не можна.`}
        onConfirm={() => remove.mutate(b.id)}
      >
        <IconAction
          label="Видалити залишок"
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 />
        </IconAction>
      </Confirm>
    </li>
  )
}

/** «Додати залишок»: a name and an amount; cleared after it is added. */
function AddBalance(): ReactElement {
  const id = useId()
  const [name, setName] = useState('')
  const [amount, setAmount] = useState<number | null>(null)
  const [currency, setCurrency] = useState<Currency>('UAH')
  const create = useApiMutation('plans', 'createBalance', {
    successMessage: 'Залишок додано',
    onSuccess: () => {
      setName('')
      setAmount(null)
    }
  })
  const { attach, reason, attempted, submit } = useFormGate(true, create.isPending)
  return (
    <form
      ref={attach}
      className="grid grid-cols-[minmax(0,1fr)_9rem_6rem_auto] items-start gap-3"
      onSubmit={(e) =>
        submit(e, () => {
          if (create.isPending || amount === null) return
          create.mutate({ name: name.trim(), amount, currency })
        })
      }
    >
      <FormAttemptContext.Provider value={attempted}>
        <Field label="Де гроші" required={REQ.name} htmlFor={`${id}-name`}>
          <Input
            id={`${id}-name`}
            value={name}
            maxLength={L.name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Напр.: Картка, готівка"
          />
        </Field>
        <NumberField
          id={`${id}-amount`}
          label="Сума"
          live
          required
          {...R.amount}
          unit={CURRENCY_SIGN[currency]}
          value={amount}
          onCommit={setAmount}
        />
        <Field label="Валюта" htmlFor={`${id}-currency`}>
          <CurrencySelect id={`${id}-currency`} value={currency} onChange={setCurrency} />
        </Field>
      </FormAttemptContext.Provider>
      <SubmitButton variant="subtle" className="mt-7" reason={reason} pending={create.isPending}>
        Додати
      </SubmitButton>
    </form>
  )
}

/**
 * «Скільки є зараз»: balances entered by hand — a card, cash, a deposit. Shown next to the plans and never counted
 * toward one by itself: how much of it belongs to a goal is the plan's «Уже відкладено», how much is for the rest of
 * the month is «Гроші на витрати до кінця місяця».
 */
export function BalancesDialog({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const { data } = useApi('plans', 'balances')
  const list = data ?? NO_BALANCES
  const totals = new Map<Currency, number>()
  for (const b of list) totals.set(b.currency, (totals.get(b.currency) ?? 0) + b.amount)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Focus goes to the first field without scrolling: «Додати залишок» under a long list scrolled the dialog
          to its bottom on open, past the list and the total. */}
      <DialogContent
        className="flex flex-col overflow-hidden sm:max-w-150"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          const content = e.currentTarget
          if (content instanceof HTMLElement)
            content.querySelector<HTMLElement>('input')?.focus({ preventScroll: true })
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-heading">Скільки є зараз</DialogTitle>
          <DialogDescription>
            Залишки на картках і готівкою, як є сьогодні. До планів вони самі не додаються: скільки
            з них призначено на ціль, вкажіть у плані в «Уже відкладено», а скільки піде на решту
            цього місяця — у «Гроші на витрати до кінця місяця» («Як пораховано»).
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-4">
            {list.length ? (
              <>
                <ul className="flex flex-col gap-1.5">
                  {list.map((b) => (
                    <BalanceRow key={b.id} b={b} />
                  ))}
                </ul>
                <p className="text-body text-muted-foreground">
                  Разом:{' '}
                  <span className="font-medium text-foreground tabular-nums">
                    {[...totals].map(([c, v]) => money(v, c)).join(' · ')}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-body leading-relaxed text-muted-foreground">
                Залишків поки немає. Додайте, де лежать гроші, — щоб бачити їх поруч із планами.
              </p>
            )}
            <AddBalance />
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
