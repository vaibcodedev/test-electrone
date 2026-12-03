import { useState, type ReactElement } from 'react'
import { Play } from 'lucide-react'
import type { ActiveTimer, TimerTarget } from '@shared/domain/time'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupInput } from '@/components/ui/input-group'
import { DESC_MAX } from './time-range'

/** Idle: one input + «Почати» (Enter starts); recent descriptions as quick-start chips. */
export function StartBar({
  target,
  recent,
  otherRunning
}: {
  target: TimerTarget
  recent: string[]
  /** A timer running on another record: starting here stops it. */
  otherRunning?: ActiveTimer | null
}): ReactElement {
  const [description, setDescription] = useState('')
  const start = useApiMutation('timer', 'start', { onSuccess: () => setDescription('') })
  const go = (text: string): void => {
    if (start.isPending) return
    start.mutate({ ...target, description: text.trim() || undefined })
  }
  return (
    <div className="flex flex-col gap-2">
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          go(description)
        }}
      >
        <InputGroup className="flex-1">
          <InputGroupInput
            value={description}
            maxLength={DESC_MAX}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Над чим працюєте?"
            aria-label="Над чим працюєте"
          />
        </InputGroup>
        {/* lime, not default: while the project is edited, CSS turns it soft (one accent — «Зберегти»). */}
        <Button type="submit" variant="lime" disabled={start.isPending}>
          <Play className="fill-current" /> Почати
        </Button>
      </form>
      {(recent.length > 0 || otherRunning) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {recent.map((r) => (
            <Button key={r} variant="soft" size="xs" className="max-w-56" onClick={() => go(r)}>
              <Play className="size-3" />
              <span className="truncate">{r}</span>
            </Button>
          ))}
          {otherRunning && (
            <span className="text-caption text-muted-foreground">
              Зараз іде таймер у «{otherRunning.title}» — його буде зупинено
            </span>
          )}
        </div>
      )}
    </div>
  )
}
