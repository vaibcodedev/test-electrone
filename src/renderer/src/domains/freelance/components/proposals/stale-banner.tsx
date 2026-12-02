import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BellRing } from 'lucide-react'
import { useApi } from '@/api/query'
import { daysSince, plural } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function StaleBanner({
  platformId,
  onOpen
}: {
  platformId: string
  onOpen: (id: string) => void
}): React.ReactElement | null {
  const navigate = useNavigate()
  const { data: stale = [] } = useApi('proposals', 'stale', { platformId })
  const [now] = useState(() => Date.now())
  if (!stale.length) return null
  return (
    <Card className="gap-3 py-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="size-4 text-warn" /> Час нагадати
        </CardTitle>
        <CardDescription>
          {stale.length} {plural(stale.length, ['відгук', 'відгуки', 'відгуків'])} без відповіді 3+
          дні. Одне коротке нагадування часто повертає клієнта.
        </CardDescription>
        <CardAction>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => navigate('/freelance/templates?purpose=freelance&situation=follow_up')}
          >
            Шаблони нагадувань
          </Button>
        </CardAction>
      </CardHeader>
      <div className="flex flex-wrap gap-1.5 px-5">
        {stale.slice(0, 8).map((p) => {
          const days = daysSince(p.sentAt, now) ?? 0
          return (
            <Button
              key={p.id}
              variant="subtle"
              size="sm"
              className="max-w-70 font-normal"
              onClick={() => onOpen(p.id)}
            >
              <span className="truncate">{p.jobTitle}</span>
              <span className="text-muted-foreground tabular-nums">
                {days} {plural(days, ['день', 'дні', 'днів'])}
              </span>
            </Button>
          )
        })}
      </div>
    </Card>
  )
}
