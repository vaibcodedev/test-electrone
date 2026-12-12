import { useId, useRef, useState, type ReactElement } from 'react'
import { ChevronDown, Plus } from 'lucide-react'
import { useApiMutation } from '@/api/query'
import { wordInputSchema } from '@shared/domain/english'
import { limitsOf, requiredOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { FieldError } from '@/components/ui/field'

const EMPTY = { term: '', translation: '', example: '', context: '' }
const LIMITS = limitsOf(wordInputSchema)
const REQUIRED = requiredOf(wordInputSchema)

/** Same names as in the word card: what was typed here is recognised there. */
const MORE: { key: Exclude<keyof typeof EMPTY, 'term'>; label: string; placeholder: string }[] = [
  { key: 'translation', label: 'Переклад', placeholder: 'Напр.: викатка' },
  { key: 'example', label: 'Приклад', placeholder: "Напр.: We'll do a staged rollout" },
  { key: 'context', label: 'Де трапилось', placeholder: 'Напр.: Slack, PR' }
]

/**
 * Inline capture over the dictionary: one field «Нове слово» with «Додати»; «Переклад, приклад» unfolds the other
 * three (all of them can be added later in the word's card). Enter in any field saves (form submit). `onAdded` lets
 * the page clear filters that would hide the new word.
 */
export function AddWordForm({ onAdded }: { onAdded?: () => void }): ReactElement {
  const [form, setForm] = useState(EMPTY)
  // Not remembered between visits: the header is low by default, opened it stays open while adding words.
  const [more, setMore] = useState(false)
  const termRef = useRef<HTMLInputElement>(null)
  const id = useId()
  const errorId = `${id}-term-error`
  const create = useApiMutation('english', 'create', {
    successMessage: 'Слово додано',
    openInEdit: false
  })
  // «Слово» is required: «Додати» is off until it is typed; Enter without it puts the cursor there and says so.
  const { attach, reason, attempted, submit } = useFormGate(true, create.isPending)
  const missingTerm = attempted && !form.term.trim()
  // Folded fields keep what was typed in them: the toggle says so, the word still goes with them.
  const hidden = !more && MORE.some(({ key }) => form[key].trim())

  const send = (): void => {
    if (create.isPending) return
    create.mutate(form, {
      onSuccess: () => {
        setForm(EMPTY)
        onAdded?.()
        termRef.current?.focus()
      }
    })
  }

  return (
    // Container query: on a narrow page the three fields go one under another instead of clipping.
    <form ref={attach} className="@container" onSubmit={(e) => submit(e, send)}>
      <Collapsible open={more} onOpenChange={setMore}>
        <div className="flex flex-wrap items-center gap-2">
          <InputGroup className="flex-[1_1_16rem]">
            <InputGroupInput
              ref={termRef}
              // N puts the cursor here: «Додати» is off while the field is empty, so N can't press it.
              data-page-new
              required={REQUIRED.term || undefined}
              aria-label="Нове слово"
              value={form.term}
              maxLength={LIMITS.term}
              placeholder="Нове слово, напр.: rollout"
              aria-invalid={missingTerm || undefined}
              data-missing={missingTerm || undefined}
              aria-describedby={missingTerm ? errorId : undefined}
              className="pl-4"
              onChange={(e) => setForm((f) => ({ ...f, term: e.target.value }))}
            />
            <InputGroupAddon align="inline-end">
              {/* Not lime: the screen's one accent is «Тренуватися» (N still starts here through data-page-new). */}
              <DisabledHint reason={reason}>
                <InputGroupButton
                  type="submit"
                  size="sm"
                  variant="subtle"
                  disabled={!!reason || create.isPending}
                >
                  <Plus /> Додати
                </InputGroupButton>
              </DisabledHint>
            </InputGroupAddon>
          </InputGroup>
          <CollapsibleTrigger asChild>
            <Button variant="soft">
              {hidden && <span aria-hidden className="size-1.5 rounded-full bg-foreground" />}
              Переклад, приклад
              {hidden && <span className="sr-only"> (заповнено)</span>}
              <ChevronDown className="transition-transform duration-200 ease-soft in-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        </div>
        {missingTerm && (
          <FieldError id={errorId} className="mt-1.5 pl-4 text-caption">
            Введіть слово або фразу
          </FieldError>
        )}
        <CollapsibleContent>
          <div className="grid grid-cols-1 gap-2 pt-3 @2xl:grid-cols-[1fr_1.5fr_1fr]">
            {MORE.map(({ key, label, placeholder }) => (
              <Field key={key} label={label} htmlFor={`${id}-${key}`}>
                <Input
                  id={`${id}-${key}`}
                  value={form[key]}
                  maxLength={LIMITS[key]}
                  placeholder={placeholder}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                />
              </Field>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </form>
  )
}
