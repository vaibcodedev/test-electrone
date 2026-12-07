import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { BellRing } from 'lucide-react'
import type { Application } from '@shared/domain/jobs'
import { useApi } from '@/api/query'
import { cn } from '@/lib/utils'
import { daysSince, plural } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { agoLabel } from '../../../model/labels'

const NO_FOLLOW_UPS: Application[] = []
/** One row at 1440, two at 960: the kanban under the banner needs the height. */
const FIRST = 4

/**
 * «Нагадати про себе» above the kanban: the oldest applications without a reply, folded to the first few
 * (`useFold`) in even columns; the rest open with «Показати ще», in a capped, scrolling area so the kanban
 * stays on screen.
 */
export function FollowUpBanner({ onOpen }: { onOpen: (id: string) => void }): ReactElement | null {
  const navigate = useNavigate()
  const { data: list = NO_FOLLOW_UPS } = useApi('jobs', 'followUps')
  const [now] = useState(() => Date.now())
  const fold = useFold(list, FIRST)
  if (!list.length) return null
  return (
    // A surface card: the status colour stays in the icon (docs/design-system.md → Цвета), no orange fill.
    <Card className="gap-3 py-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-foreground">
          <BellRing className="size-4 text-warn" /> Нагадати про себе
        </CardTitle>
        <CardDescription>
          {list.length} {plural(list.length, ['вакансія', 'вакансії', 'вакансій'])}: настав час
          нагадування або немає відповіді тиждень.
        </CardDescription>
        <CardAction>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => navigate('/freelance/templates?purpose=jobs&situation=follow_up')}
          >
            Шаблони нагадувань
          </Button>
        </CardAction>
      </CardHeader>
      <div
        className={cn(
          // Even columns, not wrapping chips: a long «посада — компанія» took a row of its own at 960 px.
          'grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] gap-1.5 px-5',
          fold.all && 'max-h-36 overflow-y-auto overscroll-contain'
        )}
      >
        {fold.shown.map((a) => (
          <Button
            key={a.id}
            variant="subtle"
            size="sm"
            className="w-full min-w-0 justify-start font-normal"
            title={a.company ? `${a.title} — ${a.company}` : a.title}
            onClick={() => onOpen(a.id)}
          >
            <span className="min-w-0 truncate">
              {a.title}
              {a.company ? ` — ${a.company}` : ''}
            </span>
            <span className="ml-auto shrink-0 text-muted-foreground">
              {agoLabel(daysSince(a.appliedAt, now))}
            </span>
          </Button>
        ))}
      </div>
      {/* Under the (scrolling) chips, one element in both states: «Згорнути» stays in view and keeps the focus. */}
      {fold.foldable && (
        <div className="-mt-1.5 px-5">
          <FoldButton fold={fold} />
        </div>
      )}
    </Card>
  )
}
