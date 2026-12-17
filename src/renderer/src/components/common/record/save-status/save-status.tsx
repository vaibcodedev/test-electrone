import { useEffect, useState, type ReactElement } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { savedWhen, type SaveState } from '@/lib/form/save-state'

const TEXT: Record<SaveState['status'], string> = {
  idle: 'Автозбереження',
  saving: 'Зберігається…',
  saved: 'Збережено',
  invalid: 'Не збережено — виправте поля',
  failed: 'Не збережено'
}

/** Re-renders once a minute while «щойно» may turn into a time. */
function useMinuteClock(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [active])
  // A save newer than the last tick is «щойно» anyway (savedWhen of a negative age).
  return now
}

/**
 * The saving state of a record that saves itself (`saveModel: 'auto'`), in place of «Зберегти» / «Скасувати»:
 * «Зберігається…» / «Збережено · щойно» / «Не збережено — виправте поля», read aloud politely. Pressed, it says how
 * saving works and offers «Повернути як було» — the record as it was when opened.
 * In a narrow header (container rec) only the icon stays (the words are still read aloud).
 */
export function SaveStatus({
  state,
  onRevert
}: {
  state: SaveState
  onRevert?: () => Promise<boolean>
}): ReactElement {
  const [open, setOpen] = useState(false)
  const now = useMinuteClock(state.status === 'saved')
  const bad = state.status === 'invalid' || state.status === 'failed'
  const text =
    state.status === 'saved'
      ? `${TEXT.saved} · ${savedWhen(state.savedAt, now)}`
      : TEXT[state.status]
  const Icon = bad ? CircleAlert : state.status === 'saving' ? LoaderCircle : CircleCheck
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          data-save-status={state.status}
          className={cn('min-w-0 text-muted-foreground', bad && 'text-destructive')}
        >
          <Icon
            aria-hidden
            className={cn(
              state.status === 'saving' && 'animate-spin motion-reduce:animate-none',
              state.status === 'saved' && 'text-success'
            )}
          />
          <span role="status" aria-live="polite" className="truncate @max-md/rec:sr-only">
            {text}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-3">
        <p className="text-body leading-relaxed">
          {bad
            ? 'Поле з помилкою не зберігається, доки його не виправити. Інші зміни вже збережено.'
            : 'Зміни зберігаються самі, щойно ви перестаєте друкувати. Кнопки «Зберегти» тут немає.'}
        </p>
        {/* Something saved since opening, or a field to throw back: the way back to the record as it was opened. */}
        {onRevert && (state.savedAt > 0 || bad) && (
          <Button
            variant="soft"
            size="sm"
            className="self-start"
            onClick={() => void onRevert().then((ok) => ok && setOpen(false))}
          >
            <Undo2 /> Повернути як було
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
