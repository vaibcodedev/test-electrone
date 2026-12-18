import { useId, useRef, useState, type ReactElement } from 'react'
import { ChevronDown } from 'lucide-react'
import { useApiMutation } from '@/api/query'
import { wordInputSchema } from '@shared/domain/english'
import { limitsOf, requiredOf } from '@/lib/form/limits'
import { cn } from '@/lib/utils'
import { Field } from '@/components/common/form/field'
import { QuickAdd } from '@/components/common/record/quick-add'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { InputGroupButton } from '@/components/ui/input-group'
import { FieldError } from '@/components/ui/field'

const EMPTY = { term: '', translation: '', example: '', context: '' }
const LIMITS = limitsOf(wordInputSchema)
const REQUIRED = requiredOf(wordInputSchema)

/** Same names as in the word card: what was typed here is recognised there. The example is the long one: own row. */
const MORE: {
  key: Exclude<keyof typeof EMPTY, 'term'>
  label: string
  placeholder: string
  wide?: boolean
}[] = [
  { key: 'translation', label: 'Переклад', placeholder: 'Напр.: викатка' },
  { key: 'context', label: 'Де трапилось', placeholder: 'Напр.: Slack, PR' },
  { key: 'example', label: 'Приклад', placeholder: "Напр.: We'll do a staged rollout", wide: true }
]

/**
 * Inline capture over the dictionary: the quick field «Нове слово» (QuickAdd) with «Переклад, приклад» inside it,
 * which unfolds the other three (all of them can be added later in the word's card). Enter in any field saves (form
 * submit). `onAdded` lets the page clear filters that would hide the new word.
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
  // «Слово» is required: «Створити» shows once it is typed; Enter without it puts the cursor there and says so.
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
    // Container query: on a narrow page the extra fields go one under another instead of clipping.
    <form ref={attach} className="@container max-w-xl" onSubmit={(e) => submit(e, send)}>
      <Collapsible open={more} onOpenChange={setMore}>
        <QuickAdd
          ref={termRef}
          label="Нове слово"
          // N puts the cursor here (data-page-new) and the submit is quiet: «Тренуватися» is the screen's lime button.
          data-page-new
          required={REQUIRED.term || undefined}
          value={form.term}
          onValueChange={(term) => setForm((f) => ({ ...f, term }))}
          maxLength={LIMITS.term}
          placeholder="Нове слово: напр. rollout"
          aria-invalid={missingTerm || undefined}
          data-missing={missingTerm || undefined}
          aria-describedby={missingTerm ? errorId : undefined}
          reason={reason}
          pending={create.isPending}
          quiet
          actions={
            <CollapsibleTrigger asChild>
              <InputGroupButton size="xs" variant="ghost">
                {hidden && <span aria-hidden className="size-1.5 rounded-full bg-foreground" />}
                Переклад, приклад
                {hidden && <span className="sr-only"> (заповнено)</span>}
                <ChevronDown className="size-3 transition-transform duration-200 ease-soft in-data-[state=open]:rotate-180" />
              </InputGroupButton>
            </CollapsibleTrigger>
          }
        />
        {missingTerm && (
          <FieldError id={errorId} className="mt-1.5 pl-4 text-caption">
            Введіть слово або фразу
          </FieldError>
        )}
        <CollapsibleContent>
          <div className="grid grid-cols-1 gap-2 pt-3 @md:grid-cols-2">
            {MORE.map(({ key, label, placeholder, wide }) => (
              <Field
                key={key}
                label={label}
                htmlFor={`${id}-${key}`}
                className={cn(wide && '@md:col-span-2')}
              >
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
