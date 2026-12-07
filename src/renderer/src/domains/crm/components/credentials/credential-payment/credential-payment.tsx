import { lazy, Suspense, useId, useState, type ReactElement } from 'react'
import { Link } from 'react-router'
import { Plus, Unlink, Wallet } from 'lucide-react'
import type { Credential, CredentialPayment as Payment } from '@shared/domain/credentials'
import { useApi, useApiMutation } from '@/api/query'
import { fmtDayFull, fmtMoney } from '@/lib/format/format'
import { Choice } from '@/components/common/form/choice'
import { Confirm } from '@/components/common/feedback/confirm'
import { FormDialog } from '@/components/common/form/form-dialog'
import { IconAction } from '@/components/common/actions/icon-action'
import { Field } from '@/components/common/form/field'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { provided } from '@/registry'
import { currentMonth, monthKey } from '@/lib/format/month'

/**
 * «Новий платіж» is Finance's own subscription dialog, provided through the registry. The factory reads the registry
 * on first render, not at import.
 */
const SubscriptionDialog = lazy(() => provided('finance.subscriptionDialog')())

/** «Платить клієнт · 12 $ / міс · 3 грудня», or «12 $ / міс · наступна оплата 3 грудня» when it is mine. */
function paymentText(p: Payment): string {
  const money = `${fmtMoney(p.amount, p.currency)} / ${p.period === 'yearly' ? 'рік' : 'міс'}`
  const next = p.nextAt
    ? p.ownExpense
      ? `наступна оплата ${fmtDayFull(p.nextAt)}`
      : fmtDayFull(p.nextAt)
    : 'платіж вимкнено'
  return [p.ownExpense ? null : 'Платить клієнт', money, next].filter(Boolean).join(' · ')
}

/** «Вибрати наявну»: links a subscription that is already in Finance. */
function LinkSubscriptionDialog({
  item,
  open,
  onOpenChange
}: {
  item: Credential
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const id = useId()
  const { data: subs = [] } = useApi('finance', 'subscriptions', undefined, { enabled: open })
  const [picked, setPicked] = useState<string>('')
  const link = useApiMutation('credentials', 'setPayment', { successMessage: 'Оплату прив’язано' })
  const options = subs.map((s) => ({
    value: s.id,
    label: `${s.title} · ${fmtMoney(s.amount, s.currency)}${s.credential ? ` (доступ «${s.credential.label}»)` : ''}`
  }))
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Оплата доступу"
      description="Регулярний платіж із «Фінанси › Витрати», який оплачує цей доступ. Він залишиться у Фінансах, а тут з’явиться сума й дата наступної оплати."
      submitLabel="Прив’язати"
      invalid={!picked}
      invalidReason="Оберіть платіж"
      pending={link.isPending}
      onSubmit={async () => {
        await link.mutateAsync({ id: item.id, subscriptionId: picked })
        onOpenChange(false)
      }}
    >
      {subs.length ? (
        <Field label="Регулярний платіж" htmlFor={`${id}-sub`}>
          <Choice
            id={`${id}-sub`}
            value={picked}
            onChange={(v) => setPicked(v ?? '')}
            options={options}
            placeholder="Оберіть платіж"
          />
        </Field>
      ) : (
        <p className="text-body text-muted-foreground">
          У «Фінансах» ще немає підписок — створіть нову з цього доступу.
        </p>
      )}
    </FormDialog>
  )
}

/**
 * The payment of an access: the line with the sum and the next date (a link to Фінанси › Витрати), or — while
 * editing — «+ Оплата»: a new subscription made from the access (name and link from it) or one that exists. The
 * subscription is the only record of the money: totals and the calendar count it once.
 */
export function CredentialPayment({ item }: { item: Credential }): ReactElement {
  const [dialog, setDialog] = useState<'new' | 'link' | null>(null)
  // A fresh form on every opening (the access may have been renamed since).
  const [seq, setSeq] = useState(0)
  const openDialog = (d: 'new' | 'link'): void => {
    setSeq((n) => n + 1)
    setDialog(d)
  }
  const unlink = useApiMutation('credentials', 'setPayment', {
    successMessage: 'Оплату відв’язано — платіж залишився у Фінансах'
  })
  const link = useApiMutation('credentials', 'setPayment', { successMessage: 'Оплату додано' })
  const p = item.payment
  if (p)
    return (
      <div className="flex min-w-0 items-center gap-2" data-credential-payment>
        <Wallet className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <Button variant="link" className="min-w-0 truncate text-caption" asChild>
          <Link
            to={p.nextAt ? `/finance/expenses?month=${monthKey(p.nextAt)}` : '/finance/expenses'}
            title={p.title}
          >
            {paymentText(p)}
          </Link>
        </Button>
        <span data-edit-only className="flex shrink-0 items-center">
          <Confirm
            title="Відв’язати оплату?"
            description={`Платіж «${p.title}» залишиться у «Фінанси › Витрати» й далі рахуватиметься там.`}
            confirmLabel="Відв’язати"
            onConfirm={() => unlink.mutate({ id: item.id, subscriptionId: null })}
          >
            <IconAction label="Відв’язати оплату">
              <Unlink />
            </IconAction>
          </Confirm>
        </span>
      </div>
    )
  return (
    <div data-edit-only className="flex">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="soft" size="xs">
            <Plus /> Оплата
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => openDialog('new')}>Новий платіж…</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openDialog('link')}>Вибрати наявну…</DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Suspense fallback={null}>
        <SubscriptionDialog
          key={`new-${seq}`}
          open={dialog === 'new'}
          onOpenChange={(o) => !o && setDialog(null)}
          month={currentMonth()}
          prefill={{ title: item.label, url: item.url }}
          payerChoice
          onSaved={(sub) => link.mutateAsync({ id: item.id, subscriptionId: sub.id })}
        />
      </Suspense>
      <LinkSubscriptionDialog
        key={`link-${seq}`}
        item={item}
        open={dialog === 'link'}
        onOpenChange={(o) => !o && setDialog(null)}
      />
    </div>
  )
}
