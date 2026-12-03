import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { BellRing } from 'lucide-react'
import { useApi } from '@/api/query'
import { daysSince, plural } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { agoLabel } from '../../../model/labels'

export function FollowUpBanner({ onOpen }: { onOpen: (id: string) => void }): ReactElement | null {
  const navigate = useNavigate()
  const { data: list = [] } = useApi('jobs', 'followUps')
  const [now] = useState(() => Date.now())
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
      <div className="flex flex-wrap gap-1.5 px-5">
        {list.slice(0, 8).map((a) => (
          <Button
            key={a.id}
            variant="subtle"
            size="sm"
            className="max-w-75 font-normal"
            onClick={() => onOpen(a.id)}
          >
            <span className="truncate">
              {a.title}
              {a.company ? ` — ${a.company}` : ''}
            </span>
            <span className="text-muted-foreground">{agoLabel(daysSince(a.appliedAt, now))}</span>
          </Button>
        ))}
      </div>
    </Card>
  )
}
