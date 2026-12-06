import { type ReactElement, useMemo, useState } from 'react'
import { SquareKanban } from 'lucide-react'
import { planTasks } from '@shared/plan-tasks'
import { useApiMutation } from '@/api/query'
import { flushAllAutosaves, useAutosave } from '@/hooks/form/use-autosave'
import { MarkdownField } from '@/components/common/editor/markdown'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PlanCardsDialog } from '../plan-cards-dialog'
import { NOTES_LIMITS } from '../../model/week'

export function WeekNotes({
  weekStart,
  summary,
  plan
}: {
  weekStart: string
  summary: string
  plan: string
}): ReactElement {
  const save = useApiMutation('review', 'saveNotes', { silent: false })
  const [s, setS] = useAutosave(summary, (next) => save.mutate({ weekStart, summary: next }))
  const [p, setP] = useAutosave(plan, (next) => save.mutate({ weekStart, plan: next }))
  const [cardsOpen, setCardsOpen] = useState(false)
  const hasTasks = useMemo(() => planTasks(p).length > 0, [p])
  return (
    <div className="col-span-12 grid grid-cols-1 gap-3 @4xl/page-grid:grid-cols-2">
      <Card>
        <CardContent>
          <MarkdownField
            label="Підсумки — що вдалося, а що ні"
            value={s}
            onChange={setS}
            placeholder="Що спрацювало? Що заважало? Що робити інакше?"
            maxLength={NOTES_LIMITS.summary}
            minHeight="160px"
          />
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <MarkdownField
            label="План на наступний тиждень"
            value={p}
            onChange={setP}
            placeholder="Що хочете встигнути? Рядок із «- [ ]» стане пунктом із галочкою"
            maxLength={NOTES_LIMITS.plan}
            minHeight="160px"
          />
          {hasTasks && (
            <Button
              variant="subtle"
              className="mt-3"
              // A plan over the limit isn't saved, and cards are made from the saved text.
              disabled={p.length > NOTES_LIMITS.plan!}
              onClick={() => {
                // Main reads the saved plan: what was just typed goes there first.
                flushAllAutosaves()
                setCardsOpen(true)
              }}
            >
              <SquareKanban /> Створити картки
            </Button>
          )}
        </CardContent>
      </Card>
      <PlanCardsDialog
        open={cardsOpen}
        onOpenChange={setCardsOpen}
        weekStart={weekStart}
        plan={p}
      />
    </div>
  )
}
