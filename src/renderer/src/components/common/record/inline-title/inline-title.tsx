import { useEffect, useRef, type ReactElement } from 'react'
import { MAX } from '@shared/domain/limits'
import { DRAFT_TITLES } from '@shared/entity-types'
import { Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Textarea } from '@/components/ui/textarea'
import { useDetailMode, useReadOnly } from '../detail-mode-model'

/** Big borderless title (shadcn Textarea, auto-growing). */
export function InlineTitle({
  value,
  onChange,
  placeholder = 'Без назви',
  className,
  maxLength = MAX.title,
  invalid,
  describedBy,
  level = 2
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
  /** Pass the schema limit (limitsOf(...).title); 200 matches most title fields. */
  maxLength?: number
  /** A required title left empty: the field itself is marked, not only the text under it. */
  invalid?: boolean
  /** id of the text that explains the error (the FieldError under the title): read out with the field. */
  describedBy?: string
  /** 1 where the title is the page's own heading (a board): the record panes beside a list keep 2. */
  level?: 1 | 2
}): ReactElement {
  const readOnly = useReadOnly()
  const { fresh } = useDetailMode()
  const field = useRef<HTMLTextAreaElement>(null)
  const focused = useRef(false)
  useEffect(() => {
    if (!fresh || readOnly || focused.current || !field.current) return
    focused.current = true
    field.current.focus({ preventScroll: true })
    // A default name («Нова нотатка») is selected to be typed over; a name the user gave (quick add,
    // conversion) keeps the caret at the end, so the first key doesn't wipe it.
    const draft = !value || Object.values(DRAFT_TITLES).some((list) => list?.includes(value))
    if (draft) field.current.select()
    else field.current.setSelectionRange(value.length, value.length)
  }, [fresh, readOnly, value])
  const Heading = level === 1 ? 'h1' : 'h2'
  if (readOnly) {
    return (
      // A 500-character title used to fill the screen: 4 lines while reading, 6 while editing (scrolls once focused).
      // tabIndex -1: opening a record from the keyboard moves focus here (never a Tab stop).
      <Heading
        data-record-title
        tabIndex={-1}
        title={value || undefined}
        // my-1 pr-7: the same text box as the textarea below (py-1), so E doesn't re-wrap or shift the title.
        // Margin, not padding: line-clamp clips at the padding box, a bottom padding showed the 5th line's tops.
        className={cn(
          'font-display min-w-0 flex-1 my-1 pr-7 text-headline line-clamp-4 leading-[1.1] wrap-anywhere outline-none',
          !value && 'text-muted-foreground/60',
          className
        )}
      >
        {value || placeholder}
      </Heading>
    )
  }
  // Editable-in-place affordance: tint + pencil on hover, tint while editing. Without it a borderless
  // title reads as static text (docs/design-system.md → Формы).
  return (
    <div className="group/title relative -mx-2 min-w-0 flex-1">
      {/* The page keeps its heading for a screen reader while the name is being edited. */}
      {level === 1 && <h1 className="sr-only">{value || placeholder}</h1>}
      <Textarea
        ref={field}
        data-record-title
        rows={1}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-label="Назва"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        // Whole lines at rest and no scrollbar lane; a longer title scrolls once the field is focused. 6lh + the top
        // padding only: with the bottom one as well, the tops of the 7th line showed under the 6th.
        // Focus like every field (DS §2): a thin inner ring (the title has no border) + the soft outer one, not lime.
        className={cn(
          'font-display min-h-0 max-h-[calc(6lh+0.25rem)] cursor-text overflow-hidden rounded-xl border-0 bg-transparent py-1 pr-9 pl-2 text-headline leading-[1.1] shadow-none transition-colors scrollbar-gutter-auto placeholder:text-muted-foreground/50 hover:bg-foreground/5 focus-visible:overflow-y-auto focus-visible:bg-foreground/5 focus-visible:inset-ring focus-visible:inset-ring-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 aria-invalid:inset-ring aria-invalid:inset-ring-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
          className
        )}
      />
      <Pencil
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground opacity-0 transition-opacity group-hover/title:opacity-100 group-focus-within/title:opacity-0"
      />
    </div>
  )
}
