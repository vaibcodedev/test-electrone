import { type ReactElement } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { planInputSchema, type Plan, type PlanContext, type PlanPatch } from '@shared/domain/plans'
import type { PlanForecast, PlanOptions, PlanResult } from '@shared/domain/plan-engine'
import { useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { IconAction } from '@/components/common/actions/icon-action'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { Badge } from '@/components/ui/badge'
import { AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { HowCounted } from '../how-counted/how-counted'
import { Rates } from '../how-counted/rates'
import { KIND_LABEL, STATUS } from '../../model/labels'
import { PlanExplain } from '../ai/plan-explain'
import { PlanFact } from '../plan-fact'
import { Schedule } from '../schedule'
import { Verdict } from '../verdict'
import { Fields } from '../plan-detail-fields'
import { Options } from '../plan-options'

const L = limitsOf(planInputSchema)

export function PlanDetail({
  plan: p,
  result: r,
  forecast: f,
  ctx,
  options,
  optionsPending,
  onClose,
  onUp,
  onDown
}: {
  plan: Plan
  result: PlanResult
  forecast: PlanForecast
  ctx: PlanContext
  /** What would make it fit, verified (only for a plan that doesn't). */
  options: PlanOptions | null
  /** The options are still being counted (in a worker). */
  optionsPending: boolean
  onClose: () => void
  onUp?: () => void
  onDown?: () => void
}): ReactElement {
  const entity = { type: 'finplan' as const, id: p.id }
  const update = useApiMutation('plans', 'update')
  const remove = useApiMutation('plans', 'remove', {
    onSuccess: () => toastTrashed('План переміщено в кошик', entity)
  })
  const save = (patch: PlanPatch): void => update.mutate({ id: p.id, patch })
  const status = STATUS[r.status]
  const late = (s: string): boolean => s === 'short' || s === 'past'
  const above = ctx.plans.slice(
    0,
    Math.max(
      0,
      ctx.plans.findIndex((x) => x.id === p.id)
    )
  )
  const blocker = late(r.status)
    ? (above.find((x) => late(f.plans.find((y) => y.id === x.id)?.status ?? ''))?.title ?? null)
    : null
  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(p.id)}
      emptyHint={false}
      headerExtra={
        <>
          <Badge variant="outline">{KIND_LABEL[p.kind]}</Badge>
          <Badge variant={status.variant}>{status.label}</Badge>
          {/* One unit: in a narrow header the pair moved to a new row together, not one arrow per row. */}
          <div role="group" aria-label="Пріоритет" className="flex shrink-0 items-center">
            <IconAction size="icon-sm" label="Підняти пріоритет" disabled={!onUp} onClick={onUp}>
              <ArrowUp />
            </IconAction>
            <IconAction
              size="icon-sm"
              label="Опустити пріоритет"
              disabled={!onDown}
              onClick={onDown}
            >
              <ArrowDown />
            </IconAction>
          </div>
        </>
      }
      aside={<EntityAside entity={entity} createdAt={p.createdAt} updatedAt={p.updatedAt} />}
    >
      <EditorStack className="@container">
        <AutoTitle
          value={p.title}
          onSave={(title) => save({ title })}
          maxLength={L.title}
          placeholder="Назва плану"
        />
        <Verdict p={p} r={r} f={f} ctx={ctx} o={options} blocker={blocker} />
        <PlanFact p={p} r={r} f={f} ctx={ctx} />
        <Fields p={p} r={r} base={ctx.settings.baseCurrency} />
        <Options p={p} r={r} f={f} ctx={ctx} o={options} pending={optionsPending} />
        <PlanExplain r={r} />
        {r.status === 'needs-rate' && <Rates f={f} settings={ctx.settings} />}
        {r.status !== 'needs-rate' && r.status !== 'needs-terms' && r.status !== 'invalid' && (
          <>
            <HowCounted f={f} r={r} ctx={ctx} />
            <Schedule f={f} r={r} ctx={ctx} />
          </>
        )}
        <AutoMarkdown
          label="Нотатка"
          value={p.note}
          onSave={(note) => save({ note })}
          placeholder="Навіщо ця ціль, домовленості"
          maxLength={L.note}
          minHeight="80px"
        />
      </EditorStack>
    </DetailPane>
  )
}
