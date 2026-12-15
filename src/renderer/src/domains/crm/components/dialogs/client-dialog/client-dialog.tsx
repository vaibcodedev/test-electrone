import { useId, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { clientInputSchema, type ClientInput } from '@shared/domain/crm'
import { EMAIL_ERROR, isLikelyEmail } from '@shared/domain/common'
import { useApiMutation } from '@/api/query'
import { limitsOf, requiredOf } from '@/lib/form/limits'
import { FormDialog } from '@/components/common/form/form-dialog'
import { Input } from '@/components/ui/input'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { useInvalidFields } from '@/components/common/form/use-invalid-fields'
import { ClientPlatformFields } from '../../platform/client-platform-fields'
import { PlatformSelect } from '../../platform/platform-select'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'

const CLIENT_L = limitsOf(clientInputSchema)

const CLIENT_REQ = requiredOf(clientInputSchema)

const EMPTY_CLIENT: ClientInput = {
  name: '',
  company: '',
  email: '',
  currency: 'USD',
  defaultBilling: 'fixed',
  defaultRate: 0,
  platformId: null,
  country: '',
  rating: null,
  totalSpent: null,
  hireRate: null,
  paymentVerified: null
}

function ClientDialogForm({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const navigate = useNavigate()
  const uid = useId()
  const [form, setForm] = useState<ClientInput>(EMPTY_CLIENT)
  const [emailBlurred, setEmailBlurred] = useState(false)
  const numbers = useInvalidFields()
  const create = useApiMutation('clients', 'create', {
    successMessage: 'Клієнта додано',
    onSuccess: (c) => {
      onOpenChange(false)
      navigate(`/clients/${c.id}`)
    }
  })
  const set = (patch: Partial<ClientInput>): void => setForm((f) => ({ ...f, ...patch }))
  const emailOk = isLikelyEmail(form.email ?? '')
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Новий клієнт"
      submitLabel="Додати клієнта"
      className="sm:max-w-140"
      invalid={!emailOk || numbers.invalid}
      pending={create.isPending}
      onSubmit={() => create.mutate({ ...form, email: (form.email ?? '').trim() })}
    >
      <Field label="Ім’я або назва" htmlFor={`${uid}-name`} required={CLIENT_REQ.name}>
        <Input
          id={`${uid}-name`}
          autoFocus
          value={form.name}
          maxLength={CLIENT_L.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Напр.: Олена Коваль"
        />
      </Field>
      <FieldRow>
        <Field label="Компанія" htmlFor={`${uid}-company`}>
          <Input
            id={`${uid}-company`}
            value={form.company}
            maxLength={CLIENT_L.company}
            onChange={(e) => set({ company: e.target.value })}
            placeholder="Напр.: Acme Studio"
          />
        </Field>
        <Field
          label="Email"
          htmlFor={`${uid}-email`}
          error={emailBlurred && !emailOk ? EMAIL_ERROR : undefined}
        >
          <Input
            id={`${uid}-email`}
            type="email"
            value={form.email}
            maxLength={CLIENT_L.email}
            aria-invalid={(emailBlurred && !emailOk) || undefined}
            onChange={(e) => set({ email: e.target.value })}
            onBlur={() => setEmailBlurred(true)}
            placeholder="name@company.com"
          />
        </Field>
      </FieldRow>
      <Field label="Платформа" htmlFor={`${uid}-platform`}>
        <PlatformSelect
          id={`${uid}-platform`}
          value={form.platformId}
          onChange={(platformId) => set({ platformId })}
        />
      </Field>
      {form.platformId && (
        <ClientPlatformFields
          currency={form.currency ?? 'USD'}
          value={{
            country: form.country ?? '',
            rating: form.rating ?? null,
            totalSpent: form.totalSpent ?? null,
            hireRate: form.hireRate ?? null,
            paymentVerified: form.paymentVerified ?? null
          }}
          onChange={(patch) => set(patch)}
          onInvalidChange={numbers.report}
        />
      )}
      {/* No payment terms here: a short form to create (best practice), the terms come by themselves — from the
          hire («Найняли» on a proposal) or from the client's first project — and are edited on the client page. */}
    </FormDialog>
  )
}

/** Opens clean every time: created anew on each opening (freshOnOpen). */
export const ClientDialog = freshOnOpen(ClientDialogForm)
