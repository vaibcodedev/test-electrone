import { memo, type ComponentProps, type ReactElement, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { Spinner } from '@/components/ui/spinner'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'

type InputProps = Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'className' | 'children'>

/**
 * The one look of a quick «add» field above a list (docs/design-system.md §8 «Поле швидкого додавання»): a ghost row —
 * dashed outline, the tiles' corner, «+» in front — at most `max-w-xl`; «Створити» shows only once something is
 * typed. The field's logic stays with the caller: it renders this inside its own `<form>` (submit = Enter or the
 * button) and decides what the submit does (`QuickCreate`, a pasted link, a word with its translation, a name that is
 * already taken). Input props (`data-page-new`, `aria-invalid`, `onKeyDown`, `ref`…) go to the input.
 */
export const QuickAdd = memo(function QuickAdd({
  label,
  value,
  onValueChange,
  reason,
  pending = false,
  submitText = 'Створити',
  submitHint,
  submitName,
  quiet = false,
  actions,
  className,
  ...input
}: InputProps & {
  /** What is added: «Нова ідея». The field's spoken name (unless `aria-label` is given) and the button's. */
  label: string
  value: string
  onValueChange: (value: string) => void
  /** Why the submit is off (useFormGate, a wrong link), shown on hover over it. */
  reason?: string
  pending?: boolean
  /** The submit's text: «Створити»; «Відкрити» when the name is already taken. */
  submitText?: string
  /** What the live submit's tooltip says instead of its name (what comes after adding). */
  submitHint?: string
  /** The submit's spoken name when it is not «Створити: нова …» («Відкрити: Acme»). */
  submitName?: string
  /** The screen already has its lime action (a header button): the submit is soft, not a second accent (in the
   *  dark theme `default` is lime). */
  quiet?: boolean
  /** Controls inside the field before the submit (Англійська: «Переклад, приклад»). */
  actions?: ReactNode
  /** On the row (InputGroup): the kanban's «Нова колонка» sets its own height and corner. */
  className?: string
}): ReactElement {
  const named = submitName ?? `${submitText}: ${label.toLowerCase()}`
  return (
    // A ghost row, not a pill with a button: the dashed outline is the «+ Поле» language, the corner the tiles'.
    // Focus is the field's inner ring (field-ring): nothing sticks out, so no padding is kept around the row for it.
    // The group's own height (h-9): the height of the page toolbar it stands in, beside the filters and the search.
    <InputGroup
      className={cn(
        'max-w-xl rounded-2xl border-dashed bg-transparent has-[[data-slot=input-group-control]:focus-visible]:border-solid',
        className
      )}
    >
      <InputGroupAddon align="inline-start">
        <Plus aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        aria-label={label}
        {...input}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="pl-0 text-body"
      />
      {(actions || value.trim()) && (
        <InputGroupAddon align="inline-end" className="gap-1">
          {actions}
          {/* Only with something typed: an empty field has nothing to submit, and a dead button was the clutter. */}
          {value.trim() && (
            <DisabledHint reason={reason} label={submitHint ?? named}>
              <InputGroupButton
                type="submit"
                size="xs"
                variant={quiet ? 'soft' : 'default'}
                disabled={!!reason || pending}
                aria-label={named}
              >
                {pending && <Spinner />}
                {submitText}
              </InputGroupButton>
            </DisabledHint>
          )}
        </InputGroupAddon>
      )}
    </InputGroup>
  )
})
