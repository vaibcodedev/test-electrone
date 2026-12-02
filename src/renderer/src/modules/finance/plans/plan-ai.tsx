import { useEffect, useId, useRef, useState, type ReactElement } from 'react'
import { ChevronDown, CircleAlert, Sparkles, X } from 'lucide-react'
import { PLAN_AI_PHRASE_MAX, type PlanAiPreview, type PlanDraft } from '@shared/domain/plan-ai'
import type { PlanResult } from '@shared/domain/plan-engine'
import { api } from '@/lib/api'
import { useApi } from '@/lib/query'
import { cn } from '@/lib/utils'
import { Field } from '@/components/common/page'
import { Markdown } from '@/components/common/markdown'
import { IconAction } from '@/components/common/icon-action'
import { SectionLabel } from '@/components/common/master-detail'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'

/** AI is on and set up: only then the buttons show (like «Запропонувати мітки»). */
export function usePlanAiReady(): boolean {
  const { data } = useApi('ai', 'status')
  return !!data?.ready
}

interface Request {
  open: boolean
  preview: PlanAiPreview | null
  sending: boolean
  error: string | null
}
const CLOSED: Request = { open: false, preview: null, sending: false, error: null }

/**
 * One request of ШІ у фінпланах: main builds it and shows it (`build`), «Надіслати» sends that very request by its id
 * (`send`). Closing the window while it is on its way cancels it and drops the answer.
 */
function useShownRequest<R>(
  build: () => Promise<PlanAiPreview>,
  send: (id: string) => Promise<R>,
  onResult: (r: R) => void
): { state: Request; start: () => void; confirm: () => void; close: () => void } {
  const [state, setState] = useState<Request>(CLOSED)
  // Bumped on every start and close: an answer that comes for an older one is dropped.
  const round = useRef(0)
  const sending = useRef(false)
  useEffect(
    () => () => {
      if (sending.current) void api.ai.cancel()
    },
    []
  )
  return {
    state,
    start: () => {
      const mine = ++round.current
      setState({ ...CLOSED, open: true })
      build().then(
        (preview) => mine === round.current && setState((s) => ({ ...s, preview })),
        (e: Error) => mine === round.current && setState((s) => ({ ...s, error: e.message }))
      )
    },
    confirm: () => {
      const preview = state.preview
      if (!preview || state.sending) return
      const mine = round.current
      sending.current = true
      setState((s) => ({ ...s, sending: true, error: null }))
      send(preview.id).then(
        (r) => {
          sending.current = false
          if (mine !== round.current) return
          setState(CLOSED)
          onResult(r)
        },
        (e: Error) => {
          sending.current = false
          if (mine === round.current) setState((s) => ({ ...s, sending: false, error: e.message }))
        }
      )
    },
    close: () => {
      round.current++
      if (sending.current) {
        sending.current = false
        void api.ai.cancel()
      }
      // Only `open` changes: the window keeps its content through the exit animation.
      setState((s) => ({ ...s, open: false }))
    }
  }
}

/**
 * «Що буде надіслано»: the request exactly as main built it — the data first, the instructions to the model under a
 * fold — and «Надіслати». Nothing goes before the click.
 */
function SendDialog({
  title,
  purpose,
  request,
  onSend,
  onClose
}: {
  title: string
  /** What the answer is for, one sentence. */
  purpose: string
  request: Request
  onSend: () => void
  onClose: () => void
}): ReactElement {
  const { preview, sending, error } = request
  const reasonId = useId()
  return (
    <Dialog open={request.open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-2xl" data-plan-ai-send>
        <DialogHeader>
          <DialogTitle className="font-display text-heading">{title}</DialogTitle>
          <DialogDescription>
            {preview
              ? `${purpose} Піде лише текст нижче — без назв, нотаток і записів. Куди: ${preview.provider}${preview.local ? ' на цьому комп’ютері, в інтернет нічого не йде' : preview.privacy ? ` — ${preview.privacy}` : ''}.`
              : purpose}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          {preview ? (
            <>
              <span className="text-caption font-semibold text-muted-foreground">
                Що буде надіслано
              </span>
              <pre
                aria-label="Що буде надіслано"
                className="rounded-xl bg-surface p-4 font-mono text-caption whitespace-pre-wrap wrap-anywhere text-foreground"
              >
                {preview.prompt}
              </pre>
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="group/fold -ml-3">
                    <ChevronDown
                      data-icon="inline-start"
                      className="transition-transform group-data-[state=open]/fold:rotate-180"
                    />
                    Інструкція для моделі
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <pre className="mt-2 rounded-xl bg-surface p-4 font-mono text-caption whitespace-pre-wrap wrap-anywhere text-muted-foreground">
                    {preview.system}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            </>
          ) : (
            !error && (
              <div className="flex flex-col gap-2" aria-busy="true">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-40 rounded-xl" />
              </div>
            )
          )}
        </DialogBody>
        <DialogFooter>
          {/* Always mounted: a live region that appears together with its text is not announced. */}
          <p
            id={reasonId}
            aria-live="polite"
            className={cn(
              'mr-auto self-center text-caption',
              error ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {error ?? (sending ? 'Чекаю на відповідь ШІ…' : '')}
          </p>
          <Button variant="soft" onClick={onClose}>
            Скасувати
          </Button>
          <Button
            variant="default"
            disabled={!preview || sending}
            aria-describedby={error ? reasonId : undefined}
            onClick={onSend}
          >
            {sending ? <Spinner data-icon="inline-start" /> : <Sparkles data-icon="inline-start" />}
            {error && preview ? 'Надіслати ще раз' : 'Надіслати'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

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

/** Statuses the engine computed: there is something to explain. */
const EXPLAINABLE = new Set(['fits', 'short', 'past', 'done', 'nothing'])

/** What the explanation was asked about: another answer of the plan drops it. */
const answerKey = (r: PlanResult): string =>
  [r.id, r.status, r.monthly, r.target, r.deadline, r.byDeadline, r.saved].join(':')

/**
 * «Пояснити розрахунок»: the model words the engine's answer and what could be cut. Its text is shown without links
 * or pictures; numbers in it that the calculation doesn't have are named as the model's own.
 */
export function PlanExplain({ r }: { r: PlanResult }): ReactElement | null {
  const ready = usePlanAiReady()
  const key = answerKey(r)
  const [answer, setAnswer] = useState<{
    key: string
    text: string
    unverified: string[]
  } | null>(null)
  const [error, setError] = useState<{ key: string; text: string } | null>(null)
  // The answer the request was built from (main reads it when the preview opens), not the one at «Надіслати».
  const asked = useRef(key)
  const request = useShownRequest(
    () => api.planAi.previewExplain({ planId: r.id }),
    (requestId) => api.planAi.explain({ id: requestId }),
    (res) => {
      if (res.ok) setAnswer({ key: asked.current, text: res.text, unverified: res.unverified })
      else setError({ key: asked.current, text: res.error })
    }
  )
  if (!ready || !EXPLAINABLE.has(r.status)) return null
  const shown = answer?.key === key ? answer : null
  const failed = error?.key === key ? error.text : null
  return (
    <section className="flex flex-col gap-2" data-plan-explain>
      <SectionLabel
        action={
          shown ? (
            <IconAction label="Сховати пояснення" onClick={() => setAnswer(null)}>
              <X />
            </IconAction>
          ) : (
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                setError(null)
                asked.current = key
                request.start()
              }}
            >
              <Sparkles data-icon="inline-start" />
              Пояснити розрахунок
            </Button>
          )
        }
      >
        Пояснення ШІ
      </SectionLabel>
      {shown ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-surface px-4 py-3">
          <Markdown source={shown.text} untrusted className="text-body" />
          {shown.unverified.length > 0 && (
            <p className="flex items-start gap-2 text-caption text-warn" role="note">
              <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {`ШІ назвав числа, яких немає в розрахунку Vault: ${shown.unverified.join(', ')}. Це його власні підрахунки — не покладайтеся на них.`}
            </p>
          )}
          <p className="text-caption text-muted-foreground">
            Текст написав ШІ. Усі числа плану рахує Vault — звіряйте з «Як пораховано».
          </p>
        </div>
      ) : (
        <p className={cn('text-caption', failed ? 'text-destructive' : 'text-muted-foreground')}>
          {failed ??
            'ШІ своїми словами пояснить цей розрахунок і що можна скоротити. Піде лише те, що ви побачите перед надсиланням: суми й параметри плану, без назв.'}
        </p>
      )}
      <SendDialog
        title="Пояснити розрахунок"
        purpose="ШІ пояснить словами розрахунок Vault і що можна скоротити; числа рахує не він."
        request={request.state}
        onSend={request.confirm}
        onClose={request.close}
      />
    </section>
  )
}
