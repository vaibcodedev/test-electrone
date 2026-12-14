import { useState, type ReactElement } from 'react'
import { CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

/** From this day on, a short month has no such day — the charge falls on its last one. */
const FIRST_SHORT_MONTH_RISK = 29

/**
 * Day of the month (1–31) as a grid in a popover: one tap instead of typing a number. Arrow keys move between the
 * days. 29–31 say what happens in a shorter month, as the month list places it (`billingDayIn`: the last day).
 * `id` goes to the trigger so `Field htmlFor` names it. `touch` — the phone app: 44px trigger and days (7 × 44 fits a
 * 390px screen).
 */
export function DayOfMonthField({
  id,
  value,
  onChange,
  invalid,
  className,
  size = 'default'
}: {
  id?: string
  value: number | null
  onChange: (day: number) => void
  invalid?: boolean
  className?: string
  size?: 'default' | 'touch'
}): ReactElement {
  const touch = size === 'touch'
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="field"
          aria-invalid={invalid || undefined}
          className={cn(
            'w-full',
            touch && 'h-11',
            value === null && 'text-muted-foreground',
            className
          )}
        >
          <CalendarDays />
          {value === null ? 'Оберіть день' : `${value}-го числа`}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-auto flex-col gap-3 rounded-2xl p-3">
        <ToggleGroup
          type="single"
          variant="chip-neutral"
          size={touch ? 'touch' : 'sm'}
          spacing={1}
          aria-label="День місяця"
          value={value === null ? '' : String(value)}
          // Radix gives '' when the chosen day is pressed again: the day stays.
          onValueChange={(v) => {
            if (!v) return
            onChange(Number(v))
            setOpen(false)
          }}
          className="grid grid-cols-7 justify-items-center rounded-xl"
        >
          {DAYS.map((d) => (
            <ToggleGroupItem
              key={d}
              value={String(d)}
              aria-label={`${d}-го числа`}
              className={touch ? 'w-11 px-0' : 'w-8 px-0'}
            >
              {d}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {value !== null && value >= FIRST_SHORT_MONTH_RISK && (
          <p className="max-w-56 text-caption text-muted-foreground">
            У коротших місяцях списання припадає на останній день місяця.
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}
