import { useId, useState, type KeyboardEvent, type ReactElement } from 'react'
import { useStashedDraft } from '../../lib/form-stash'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { FieldGroup } from '@/components/ui/field'
import { SubmitButton } from '@/components/common/form/submit-button'
import { FormAttemptContext } from '@/hooks/form/use-field-control'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { cn } from '@/lib/utils'
import type { PhoneOpInput } from '@shared/domain/phone'
import { useKeyboardInset } from '../../lib/use-keyboard-inset'
import {
  buildOp,
  fieldErrors,
  missingOf,
  rulesOf,
  unchanged,
  visibleFields,
  type DraftValue,
  type FormContext,
  type FormSpec
} from '../../model/forms'
import { OpField } from '../op-field'

const SAVE_FAILED = 'Не вдалося зберегти на телефоні. Спробуйте ще раз.'

/** Enter in a one-line field goes to the next field (the keyboard's «далі»), in the last one it sends the form. */
function enterMovesOn(e: KeyboardEvent<HTMLFormElement>): void {
  const el = e.target
  if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(el instanceof HTMLInputElement)) return
  e.preventDefault()
  const fields = [...e.currentTarget.querySelectorAll<HTMLElement>('input, textarea')].filter(
    (x) => !x.hidden && x.getAttribute('aria-hidden') !== 'true' && !x.closest('[hidden]')
  )
  const next = fields[fields.indexOf(el) + 1]
  if (next) next.focus()
  else e.currentTarget.requestSubmit()
}

/**
 * A phone form (a new record, or a change of one — only what changed is sent): what is required first, the rest under
 * «Ще поля»; the submit stays on a bar above the keyboard. The desktop's form rules (useFormGate: the reason in the
 * button, the first field to fix gets the focus; limits and required fields from the schema) — and the operation is
 * checked by the same schema Vault checks it with.
 */
export function OpForm({
  spec,
  ctx,
  onSubmit
}: {
  spec: FormSpec
  ctx: FormContext
  /** Keeps the operation on the phone (and sends it); throws when it couldn't be kept. */
  onSubmit: (op: PhoneOpInput) => Promise<void>
}): ReactElement {
  useKeyboardInset()
  const base = useId()
  // A restart for a newer app keeps what was typed (lib/form-stash.ts) — a change only while the record is the same
  // version: typed over an older one, it would send that version's values back.
  const [draft, setDraft] = useStashedDraft(
    `${spec.op}/${ctx.target ?? ''}/${JSON.stringify(spec.fixed?.(ctx) ?? {})}`,
    () => spec.initial(ctx)
  )
  const [more, setMore] = useState(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const { attach, submit, reason: gateReason, attempted } = useFormGate(true, pending)
  const rules = rulesOf(spec.op)
  const fields = visibleFields(spec, ctx, draft)
  const errors = fieldErrors(spec, ctx, draft)
  const missing = missingOf(spec, ctx, draft)
  const folded = fields.filter((f) => f.folded)
  const foldedError = folded.some((f) => errors[f.name])
  // Choices and dates aren't text the browser checks: their «required» is counted here.
  const reason =
    gateReason ??
    (missing.length
      ? `Заповніть: ${missing.join(', ')}`
      : Object.keys(errors).length
        ? 'Виправте поля з помилками'
        : unchanged(spec, ctx, draft)
          ? 'Нічого не змінено'
          : undefined)

  const change = (name: string, value: DraftValue): void => {
    setFailed(null)
    setDraft((d) => {
      const next = { ...d, [name]: value }
      return spec.derive ? spec.derive(name, next, ctx) : next
    })
  }

  const send = async (): Promise<void> => {
    if (reason) {
      if (foldedError) setMore(true)
      return
    }
    setPending(true)
    try {
      await onSubmit(buildOp(spec, ctx, draft))
    } catch {
      setFailed(SAVE_FAILED)
      setPending(false)
    }
  }

  const field = (f: (typeof fields)[number]): ReactElement => (
    <OpField
      key={f.name}
      field={f}
      id={`${base}-${f.name}`}
      draft={draft}
      ctx={ctx}
      rules={rules}
      error={errors[f.name]}
      onChange={change}
    />
  )

  return (
    <form
      ref={attach}
      noValidate
      onSubmit={(e) => submit(e, send)}
      onKeyDown={enterMovesOn}
      className="flex flex-col gap-6"
    >
      <FormAttemptContext.Provider value={attempted}>
        <FieldGroup className="gap-5">{fields.filter((f) => !f.folded).map(field)}</FieldGroup>
        {folded.length > 0 && (
          <Collapsible open={more} onOpenChange={setMore} className="flex flex-col gap-5">
            <CollapsibleTrigger asChild>
              <Button type="button" variant="soft" size="lg" className="self-start">
                <ChevronDown className={cn('transition-transform', more && 'rotate-180')} />
                {more ? 'Менше полів' : `Ще поля · ${folded.length}`}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <FieldGroup className="gap-5">{folded.map(field)}</FieldGroup>
            </CollapsibleContent>
          </Collapsible>
        )}
      </FormAttemptContext.Provider>
      {failed && (
        <p role="alert" className="text-body text-destructive">
          {failed}
        </p>
      )}
      {/* Room for the bar below: the last field is never under it. */}
      <div aria-hidden className="h-28" />
      <div className="fixed inset-x-0 bottom-(--keyboard) z-30 bg-background/95 px-[max(0.5rem,env(safe-area-inset-left))] pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-2xl flex-col gap-1.5 px-2 [&>*]:w-full">
          {/* A finger gets no tooltip: why the button is off is said above it. */}
          {reason && (
            <p aria-hidden className="line-clamp-2 text-center text-caption text-muted-foreground">
              {reason}
            </p>
          )}
          <SubmitButton
            variant="lime"
            size="lg"
            reason={reason}
            pending={pending}
            className="w-full"
          >
            {spec.submit}
          </SubmitButton>
        </div>
      </div>
    </form>
  )
}
