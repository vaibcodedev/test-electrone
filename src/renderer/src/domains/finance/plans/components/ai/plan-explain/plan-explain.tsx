import { useRef, useState, type ReactElement } from 'react'
import { CircleAlert, Sparkles, X } from 'lucide-react'
import type { PlanResult } from '@shared/domain/plan-engine'
import { api } from '@/api/client'
import { usePlanAiReady } from '../../../hooks/use-plan-ai-ready'
import { cn } from '@/lib/utils'
import { Markdown } from '@/components/common/editor/markdown'
import { IconAction } from '@/components/common/actions/icon-action'
import { SectionLabel } from '@/components/common/data/section-label'
import { Button } from '@/components/ui/button'
import { useShownRequest } from '../../../hooks/use-shown-request'
import { SendDialog } from '../send-dialog'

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
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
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
