import { useId, useState, type ReactElement } from 'react'
import { Sparkles } from 'lucide-react'
import { PLAN_AI_PHRASE_MAX, type PlanDraft } from '@shared/domain/plan-ai'
import { api } from '@/api/client'
import { usePlanAiReady } from '../../../hooks/use-plan-ai-ready'
import { cn } from '@/lib/utils'
import { Field } from '@/components/common/form/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { useShownRequest } from '../../../hooks/use-shown-request'
import { SendDialog } from '../send-dialog'

/**
 * «Заповнити з фрази» at the top of «Новий план»: the phrase goes to AI only after the person saw the request; the
 * answer fills the fields below and nothing else — the plan is created by «Створити план», as always.
 */
export function PlanDraftField({
  onFill,
  autoFocus
}: {
  onFill: (draft: PlanDraft) => void
  /** The first field of the form: the caret starts here (the name is filled by the answer). */
  autoFocus?: boolean
}): ReactElement | null {
  const id = useId()
  const ready = usePlanAiReady()
  const [phrase, setPhrase] = useState('')
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const request = useShownRequest(
    () => api.planAi.previewDraft({ phrase: phrase.trim() }),
    (requestId) => api.planAi.draft({ id: requestId }),
    (r) => {
      if (!r.ok) {
        setNote({ ok: false, text: r.error })
        return
      }
      onFill(r.draft)
      setNote({
        ok: true,
        text: 'Поля заповнено з фрази — перевірте їх і натисніть «Створити план».'
      })
    }
  )
  if (!ready) return null
  const ask = (): void => {
    if (!phrase.trim()) return
    setNote(null)
    request.start()
  }
  return (
    <>
      <Field
        label="Заповнити з фрази"
        htmlFor={`${id}-phrase`}
        hint="ШІ заповнить поля нижче. Перед надсиланням покаже, що саме піде."
      >
        <InputGroup>
          <InputGroupInput
            id={`${id}-phrase`}
            value={phrase}
            autoFocus={autoFocus}
            maxLength={PLAN_AI_PHRASE_MAX}
            placeholder="Напр.: відкласти 200 тисяч за 8 місяців"
            onChange={(e) => setPhrase(e.target.value)}
            onKeyDown={(e) => {
              // Enter here asks AI; it must not submit the plan form around it.
              if (e.key === 'Enter') {
                e.preventDefault()
                ask()
              }
            }}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton variant="soft" disabled={!phrase.trim()} onClick={ask}>
              <Sparkles data-icon="inline-start" />
              Заповнити
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </Field>
      <p
        aria-live="polite"
        role={note && !note.ok ? 'alert' : undefined}
        className={cn(
          'text-caption empty:hidden',
          note?.ok ? 'text-muted-foreground' : 'text-destructive'
        )}
      >
        {note?.text}
      </p>
      <SendDialog
        title="Заповнити план з фрази"
        purpose="ШІ перетворить фразу на поля плану; створите план ви самі кнопкою «Створити план»."
        request={request.state}
        onSend={request.confirm}
        onClose={request.close}
      />
    </>
  )
}
