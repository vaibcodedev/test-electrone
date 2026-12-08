import { useId, type ReactElement } from 'react'
import {
  credentialSchemas,
  type Credential,
  type CredentialInput,
  type CredentialPatch
} from '@shared/domain/credentials'
import { useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { cn } from '@/lib/utils'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { Choice } from '@/components/common/form/choice'
import { DatePicker } from '@/components/common/form/date-picker'
import { NumberField } from '@/components/common/form/number-field'
import { SubmitButton } from '@/components/common/form/submit-button'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { FormAttemptContext } from '@/hooks/form/use-field-control'
import { NO_CHANGES } from '@/lib/form/edit-session'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { escapeCloses } from '@/hooks/form/use-inline-form'
import { useCredentialDraft } from '../../../hooks/use-credential-draft'
import { KIND_FORM, type FormField } from '../../../model/credential-kinds'
import { type CredentialOwner, type OwnerChoice } from '../../../model/types'
import { WHOLE_CLIENT } from '../../../model/credential-form'
import { SecretField } from '../secret-field'
import { PairsField } from '../pairs-field'
import { KindPicker } from '../kind-picker'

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
  /** On the client page: «Для» — the whole client or one of its projects. */
  owners?: OwnerChoice
  onDone: () => void
}): ReactElement {
  const uid = useId()
  const {
    target,
    setTarget,
    kind,
    setKind,
    values,
    set,
    secrets,
    setSecrets,
    cleared,
    setCleared,
    pairs,
    setPairs,
    REQ,
    L,
    R,
    payload,
    ownerPatch,
    unchanged,
    stored,
    fieldError
  } = useCredentialDraft(initial, owners)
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

  const renderField = (f: FormField): ReactElement => {
    const id = `${uid}-${f.key}`
    const required = REQ[f.key as keyof typeof REQ]
    const wide = cn(f.wide && 'col-span-2')
    const error = fieldError(f)
    switch (f.type) {
      case 'secret':
        return (
          <SecretField
            key={f.key}
            field={f}
            id={id}
            value={secrets[f.key] ?? ''}
            stored={stored(f.key)}
            cleared={cleared.has(f.key)}
            // A key that is stored already isn't asked for again.
            required={!!required && !stored(f.key)}
            max={L[f.key as keyof typeof L]}
            error={error}
            onChange={(v) => setSecrets((s) => ({ ...s, [f.key]: v }))}
            onClear={(clear) =>
              setCleared((c) => {
                const next = new Set(c)
                if (clear) next.add(f.key)
                else next.delete(f.key)
                return next
              })
            }
          />
        )
      case 'port':
        return (
          <NumberField
            key={f.key}
            id={id}
            className={wide}
            label={f.label}
            integer
            live
            {...R[f.key as keyof typeof R]}
            placeholder={String(f.defaultPort(values))}
            value={(values[f.key] as number | null) ?? null}
            onCommit={(v) => set(f.key, v)}
          />
        )
      case 'choice':
        return (
          <Field key={f.key} label={f.label} htmlFor={id} required={required} className={wide}>
            {f.segmented ? (
              <Segmented
                className="w-fit"
                size="default"
                value={String(values[f.key] ?? f.options[0].value)}
                onChange={(v) => set(f.key, v)}
                options={f.options}
              />
            ) : (
              <Choice
                id={id}
                value={String(values[f.key] ?? '')}
                onChange={(v) => set(f.key, v)}
                options={f.options}
              />
            )}
          </Field>
        )
      case 'date':
        return (
          <Field key={f.key} label={f.label} htmlFor={id} className={wide}>
            <DatePicker
              id={id}
              value={(values[f.key] as number | null) ?? null}
              onChange={(v) => set(f.key, v)}
            />
          </Field>
        )
      case 'switch':
        return (
          <div key={f.key} className={cn('flex items-center gap-3 self-end pb-2', wide)}>
            <Switch
              id={id}
              checked={values[f.key] === true}
              onCheckedChange={(v) => set(f.key, v)}
            />
            <Label htmlFor={id} className="text-body text-foreground">
              {f.label}
            </Label>
          </div>
        )
      case 'pairs':
        return <PairsField key={f.key} id={id} pairs={pairs} onChange={setPairs} />
      default:
        return (
          <Field
            key={f.key}
            label={f.label}
            htmlFor={id}
            required={required}
            className={wide}
            error={error}
          >
            <Input
              id={id}
              type={f.type === 'url' ? 'url' : 'text'}
              autoFocus={f.key === 'label' && !initial}
              className={cn(
                f.type === 'text' && f.mono && 'font-mono',
                f.type === 'host' && 'font-mono'
              )}
              spellCheck={f.type === 'text' && !f.mono}
              value={String(values[f.key] ?? '')}
              maxLength={L[f.key as keyof typeof L]}
              aria-invalid={!!error || undefined}
              placeholder={'placeholder' in f ? f.placeholder : undefined}
              onChange={(e) => set(f.key, e.target.value)}
            />
          </Field>
        )
    }
  }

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
            <Field label="Для" htmlFor={`${uid}-owner`} className="col-span-2">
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
          {kind && KIND_FORM[kind].map(renderField)}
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
