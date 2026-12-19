import { useId, type ReactElement } from 'react'
import {
  credentialSchemas,
  type Credential,
  type CredentialInput,
  type CredentialPatch
} from '@shared/domain/credentials'
import { useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { Choice } from '@/components/common/form/choice'
import { SubmitButton } from '@/components/common/form/submit-button'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { FormAttemptContext } from '@/hooks/form/use-field-control'
import { NO_CHANGES } from '@/lib/form/edit-session'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { escapeCloses } from '@/hooks/form/use-inline-form'
import { useCredentialDraft } from '../../../hooks/use-credential-draft'
import { FieldRow } from '@/components/common/form/field-row'
import { formRows, KIND_FORM } from '../../../model/credential-kinds'
import { type CredentialOwner, type OwnerChoice } from '../../../model/types'
import { WHOLE_CLIENT } from '../../../model/credential-form'
import { KindPicker } from '../kind-picker'
import { CredentialField } from '../credential-field'

const NOTES_MAX = limitsOf(credentialSchemas.account).notes

/**
 * «+ Доступ» and the row's pencil: the kind first (chips), then that kind's fields. Required ones come from the
 * kind's schema (requiredOf), so «Додати доступ» stays off until the minimum is there (useFormGate).
 */
export function CredentialForm({
  initial,
  owner,
  owners,
  onDone
}: {
  initial?: Credential
  owner: CredentialOwner
  /** On the client page: «Належить до» — the whole client or one of its projects. */
  owners?: OwnerChoice
  onDone: () => void
}): ReactElement {
  const uid = useId()
  const draft = useCredentialDraft(initial, owners)
  const { target, setTarget, kind, setKind, values, set, payload, ownerPatch, unchanged } = draft
  const create = useApiMutation('credentials', 'create', {
    successMessage: 'Доступ додано',
    onSuccess: onDone
  })
  const update = useApiMutation('credentials', 'update', {
    successMessage: 'Доступ збережено',
    onSuccess: onDone
  })
  const pending = create.isPending || update.isPending
  const { attach, reason: gateReason, attempted, submit } = useFormGate(true, pending)

  return (
    <Card className="p-4" data-credential-form>
      <form
        ref={attach}
        className="grid grid-cols-2 gap-3"
        onKeyDown={escapeCloses(onDone)}
        onSubmit={(e) =>
          submit(e, () => {
            if (!kind || !payload || pending || unchanged) return
            if (initial)
              update.mutate({
                id: initial.id,
                patch: { ...payload, ...ownerPatch } as CredentialPatch
              })
            else create.mutate({ ...payload, ...(ownerPatch ?? owner) } as CredentialInput)
          })
        }
      >
        <FormAttemptContext.Provider value={attempted}>
          <div className="col-span-2 flex flex-col gap-2">
            <KindPicker value={kind} onChange={setKind} />
            {!kind && (
              <p className="text-caption text-muted-foreground">
                Оберіть, що це за доступ: від типу залежать поля й швидкі дії.
              </p>
            )}
          </div>
          {kind && owners && owners.projects.length > 0 && (
            <Field label="Належить до" htmlFor={`${uid}-owner`} className="col-span-2">
              <Choice
                id={`${uid}-owner`}
                className="sm:max-w-80"
                value={target}
                onChange={(v) => setTarget(v ?? WHOLE_CLIENT)}
                options={[
                  { value: WHOLE_CLIENT, label: 'Увесь клієнт' },
                  ...owners.projects.map((p) => ({ value: p.id, label: `Проєкт: ${p.title}` }))
                ]}
              />
            </Field>
          )}
          {kind &&
            formRows(KIND_FORM[kind]).map((row) => {
              const fields = row.map((f) => (
                <CredentialField
                  key={f.key}
                  field={f}
                  id={`${uid}-${f.key}`}
                  draft={draft}
                  autoFocus={f.key === 'label' && !initial}
                />
              ))
              return row[0].wide ? (
                fields
              ) : (
                <FieldRow key={row[0].key} className="col-span-2">
                  {fields}
                </FieldRow>
              )
            })}
          {kind && (
            <Field
              label="Нотатка"
              htmlFor={`${uid}-notes`}
              className="col-span-2"
              count={{ length: String(values.notes ?? '').length, max: NOTES_MAX }}
            >
              <Textarea
                id={`${uid}-notes`}
                className="min-h-12"
                maxLength={NOTES_MAX}
                value={String(values.notes ?? '')}
                onChange={(e) => set('notes', e.target.value)}
              />
            </Field>
          )}
          <div className="col-span-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onDone}>
              Скасувати
            </Button>
            <SubmitButton
              variant="subtle"
              reason={
                !kind ? 'Оберіть тип доступу' : (gateReason ?? (unchanged ? NO_CHANGES : undefined))
              }
              disabled={!kind}
              pending={pending}
            >
              {initial ? 'Зберегти' : 'Додати доступ'}
            </SubmitButton>
          </div>
        </FormAttemptContext.Provider>
      </form>
    </Card>
  )
}
