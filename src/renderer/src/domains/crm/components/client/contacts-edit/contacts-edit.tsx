import { useId, type ReactElement } from 'react'
import { clientInputSchema, type Client, type ClientPatch } from '@shared/domain/crm'
import { EMAIL_ERROR, isLikelyEmail, isLikelyPhone, PHONE_ERROR } from '@shared/domain/common'
import { limitsOf } from '@/lib/form/limits'
import { LinkInput } from '@/components/common/form/link-input'
import { Field } from '@/components/common/form/field'
import { Input } from '@/components/ui/input'
import { COMPANY_ID } from '../../../model/constants'
import { CheckedField } from '../checked-field'

const CLIENT_L = limitsOf(clientInputSchema)

const CONTACT_FIELDS: {
  key: 'company' | 'messenger'
  label: string
  placeholder: string
}[] = [
  { key: 'company', label: 'Компанія', placeholder: 'Напр.: Acme Studio' },
  { key: 'messenger', label: 'Месенджер', placeholder: 'Telegram @username' }
]

export function ContactsEdit({
  c,
  patch
}: {
  c: Client
  patch: (p: ClientPatch) => void
}): ReactElement {
  const uid = useId()
  const [company, messenger] = CONTACT_FIELDS
  const text = (f: (typeof CONTACT_FIELDS)[number]): ReactElement => {
    const id = f.key === 'company' ? COMPANY_ID : `${uid}-${f.key}`
    return (
      <Field key={f.key} label={f.label} htmlFor={id}>
        <Input
          id={id}
          defaultValue={c[f.key]}
          placeholder={f.placeholder}
          maxLength={CLIENT_L[f.key]}
          onBlur={(e) => e.target.value !== c[f.key] && patch({ [f.key]: e.target.value.trim() })}
        />
      </Field>
    )
  }
  return (
    <>
      {text(company)}
      <CheckedField
        label="Email"
        type="email"
        value={c.email}
        placeholder="name@company.com"
        maxLength={CLIENT_L.email}
        check={isLikelyEmail}
        error={EMAIL_ERROR}
        onSave={(email) => patch({ email })}
      />
      <CheckedField
        label="Телефон"
        type="tel"
        value={c.phone}
        placeholder="+380 67 123 45 67"
        maxLength={CLIENT_L.phone}
        check={isLikelyPhone}
        error={PHONE_ERROR}
        onSave={(phone) => patch({ phone })}
      />
      {text(messenger)}
      <LinkInput
        label="Сайт"
        value={c.website}
        placeholder="https://"
        maxLength={CLIENT_L.website}
        openLabel="Відкрити сайт"
        onSave={(website) => patch({ website })}
      />
    </>
  )
}
