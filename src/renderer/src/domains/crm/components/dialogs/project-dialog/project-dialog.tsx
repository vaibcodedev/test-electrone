import { useId, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import {
  projectInputSchema,
  type BillingType,
  type ClientSummary,
  type Currency,
  type ProjectInput
} from '@shared/domain/crm'
import { useApi, useApiMutation } from '@/api/query'
import { limitsOf, rangesOf, requiredOf, DUE_BEFORE_START } from '@/lib/form/limits'
import { FormDialog } from '@/components/common/form/form-dialog'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { CurrencySelect } from '@/components/common/form/currency-select'
import { DatePicker } from '@/components/common/form/date-picker'
import { NumberField } from '@/components/common/form/number-field'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { BillingPicker } from '../../billing-picker'
import { amountPatch } from '../../../model/money'
import { ClientCombobox } from '../../client/client-combobox'
import { FeeField } from '../../platform/fee-field'
import { PlatformSelect } from '../../platform/platform-select'
import { usePlatforms } from '../../../hooks/use-platforms'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'
import { AmountField } from '../amount-field'

const PROJECT_L = limitsOf(projectInputSchema)

const PROJECT_R = rangesOf(projectInputSchema)

const PROJECT_REQ = requiredOf(projectInputSchema)

const emptyProject = (clientId: string | null): ProjectInput => ({
  title: '',
  clientId,
  billing: 'fixed',
  rate: 0,
  fixedPrice: 0,
  currency: 'USD',
  budgetHours: 0,
  startAt: null,
  dueAt: null,
  platformId: null,
  feePercent: null
})

/**
 * The chosen client's usual terms, applied only to the fields the person hasn't changed yet: picking a client
 * after typing a price keeps the price. The amount (rate / fixed price) counts as one field.
 */
function withClientDefaults(
  form: ProjectInput,
  c: ClientSummary,
  touched: ReadonlySet<keyof ProjectInput>
): ProjectInput {
  const next = { ...form }
  if (!touched.has('billing')) next.billing = c.defaultBilling
  if (!touched.has('currency')) next.currency = c.currency
  if (!touched.has('platformId')) next.platformId = c.platformId
  // The client's amount means a rate or a price only under the client's own billing type.
  if (!touched.has('rate') && !touched.has('fixedPrice') && next.billing === c.defaultBilling)
    Object.assign(next, amountPatch(next.billing, c.defaultRate))
  return next
}

function ProjectDialogForm({
  open,
  onOpenChange,
  clientId
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId?: string
}): ReactElement {
  const navigate = useNavigate()
  const uid = useId()
  const [form, setForm] = useState<ProjectInput>(() => emptyProject(clientId ?? null))
  const [touched, setTouched] = useState<ReadonlySet<keyof ProjectInput>>(() => new Set())
  // The client the dialog was opened for (client page): its terms arrive after the dialog opens.
  const { data: ownerClient } = useApi('clients', 'get', clientId ?? '', {
    enabled: open && !!clientId
  })
  // Created anew on each opening (freshOnOpen); the owner's terms are applied once when they arrive, to the
  // fields not typed yet.
  const [appliedFor, setAppliedFor] = useState<string | null>(null)
  if (open && ownerClient && ownerClient.id === clientId && appliedFor !== ownerClient.id) {
    setAppliedFor(ownerClient.id)
    setForm((f) =>
      f.clientId === ownerClient.id ? withClientDefaults(f, ownerClient, touched) : f
    )
  }
  const create = useApiMutation('projects', 'create', {
    successMessage: 'Проєкт створено',
    onSuccess: (p) => {
      onOpenChange(false)
      navigate(`/projects/${p.id}`)
    }
  })
  const set = (patch: Partial<ProjectInput>): void => {
    setTouched((t) => new Set([...t, ...(Object.keys(patch) as (keyof ProjectInput)[])]))
    setForm((f) => ({ ...f, ...patch }))
  }
  const pickClient = (c: ClientSummary | null): void => {
    setTouched((t) => new Set([...t, 'clientId']))
    setForm((f) => {
      const next = { ...f, clientId: c?.id ?? null }
      return c ? withClientDefaults(next, c, touched) : next
    })
    setAppliedFor(c?.id ?? null)
  }
  // The terms came from the client and weren't changed here: say so, a changed one stays this project's own.
  const fromClient = !!form.clientId && appliedFor === form.clientId && !touched.has('billing')
  const billing = (form.billing ?? 'fixed') as BillingType
  const currency = (form.currency ?? 'USD') as Currency
  const platforms = usePlatforms()
  const platform = platforms.find((x) => x.id === form.platformId)
  const numbers = useInvalidFields()
  // A retainer without a start date starts today (see onSubmit).
  const startAt = form.startAt ?? (billing === 'retainer' ? new Date().setHours(0, 0, 0, 0) : null)
  const dueBeforeStart = !!startAt && !!form.dueAt && form.dueAt < startAt

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Новий проєкт"
      submitLabel="Створити проєкт"
      className="sm:max-w-140"
      invalid={dueBeforeStart || numbers.invalid}
      pending={create.isPending}
      onSubmit={() =>
        create.mutate({
          ...form,
          startAt:
            billing === 'retainer'
              ? (form.startAt ?? new Date().setHours(0, 0, 0, 0))
              : form.startAt
        })
      }
    >
      <Field label="Назва" htmlFor={`${uid}-title`} required={PROJECT_REQ.title}>
        <Input
          id={`${uid}-title`}
          autoFocus
          value={form.title}
          maxLength={PROJECT_L.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="Напр.: Редизайн магазину"
        />
      </Field>
      <Field label="Клієнт" htmlFor={`${uid}-client`}>
        <ClientCombobox
          id={`${uid}-client`}
          value={form.clientId ?? null}
          currentName={
            ownerClient && ownerClient.id === form.clientId ? ownerClient.name : undefined
          }
          onChange={pickClient}
        />
      </Field>
      <FieldRow>
        <Field label="Платформа" htmlFor={`${uid}-platform`}>
          <PlatformSelect
            id={`${uid}-platform`}
            value={form.platformId}
            onChange={(platformId) =>
              set({ platformId, feePercent: platformId ? form.feePercent : null })
            }
          />
        </Field>
        {form.platformId && billing !== 'none' && (
          <FeeField
            value={form.feePercent}
            platformDefault={platform?.defaultFeePercent}
            platformName={platform?.name}
            onChange={(feePercent) => set({ feePercent })}
            onInvalidChange={numbers.report('feePercent')}
          />
        )}
      </FieldRow>
      <Field
        label="Оплата"
        hint={
          fromClient
            ? 'З умов клієнта за замовчуванням — тут змінюється лише для цього проєкту'
            : undefined
        }
      >
        <BillingPicker value={billing} onChange={(b) => set({ billing: b })} />
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <AmountField
          id={`${uid}-amount`}
          billing={billing}
          currency={currency}
          value={billing === 'hourly' ? (form.rate ?? 0) : (form.fixedPrice ?? 0)}
          max={(billing === 'hourly' ? PROJECT_R.rate : PROJECT_R.fixedPrice)?.max}
          onChange={(v) => set(billing === 'hourly' ? { rate: v } : { fixedPrice: v })}
          onValidityChange={numbers.report('amount')}
        />
        {billing !== 'none' && (
          <Field label="Валюта" htmlFor={`${uid}-currency`}>
            <CurrencySelect
              id={`${uid}-currency`}
              value={currency}
              onChange={(next) => set({ currency: next })}
            />
          </Field>
        )}
        {billing === 'hourly' && (
          <NumberField
            id={`${uid}-budget`}
            label="Бюджет"
            unit="год"
            value={form.budgetHours || null}
            {...PROJECT_R.budgetHours}
            step={0.5}
            placeholder="без ліміту"
            live
            onCommit={(v) => set({ budgetHours: v ?? 0 })}
            onValidityChange={numbers.report('budgetHours')}
          />
        )}
        {billing === 'retainer' && (
          <Field label="Ретейнер з">
            <DatePicker
              value={form.startAt ?? null}
              onChange={(startAt) => set({ startAt })}
              placeholder="Сьогодні"
            />
          </Field>
        )}
        <Field
          label={billing === 'retainer' ? 'Ретейнер до' : 'Дедлайн'}
          error={dueBeforeStart ? DUE_BEFORE_START : undefined}
        >
          <DatePicker
            value={form.dueAt ?? null}
            min={startAt}
            invalid={dueBeforeStart}
            onChange={(dueAt) => set({ dueAt })}
            placeholder="Без терміну"
          />
        </Field>
      </div>
    </FormDialog>
  )
}

/** Opens clean every time: created anew on each opening (freshOnOpen). */
export const ProjectDialog = freshOnOpen(ProjectDialogForm, { identity: (p) => p.clientId })
