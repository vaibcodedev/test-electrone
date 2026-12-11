import * as React from 'react'
import { cn } from '@/lib/utils'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { useFieldControl, useFieldCount } from '@/hooks/form/use-field-control'

function Textarea({ className, readOnly, onInput, ...props }: React.ComponentProps<'textarea'>) {
  const viewMode = useReadOnly()
  const empty = props.value === '' || props.value === undefined || props.value === null
  const field = useFieldControl(props.id)
  // An uncontrolled field (defaultValue) is counted from what is typed.
  const [typed, setTyped] = React.useState<number | null>(null)
  const length =
    typeof props.value === 'string'
      ? props.value.length
      : (typed ?? String(props.defaultValue ?? '').length)
  useFieldCount(props.id, length, viewMode ? undefined : props.maxLength)
  return (
    <textarea
      onInput={(e) => {
        if (typeof props.value !== 'string') setTyped(e.currentTarget.value.length)
        onInput?.(e)
      }}
      aria-describedby={field.describedBy}
      aria-invalid={field.invalid}
      required={field.required}
      readOnly={readOnly || viewMode}
      data-view={viewMode || undefined}
      data-empty={viewMode && empty ? true : undefined}
      data-slot="textarea"
      className={cn(
        // Grows with content up to ~26rem (or half the window), then scrolls inside. field-sizing grows height only: min-w-0/max-w-full + overflow-wrap stop a long unbroken word from widening the parent.
        'flex field-sizing-content min-h-16 max-h-[min(50vh,26rem)] w-full min-w-0 max-w-full resize-none overflow-y-auto wrap-anywhere rounded-xl border border-input bg-foreground/4 hover:border-foreground/40 px-3 py-2 text-body leading-relaxed transition-[border-color,box-shadow,background-color] outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:border-ring focus-visible:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/25',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
        className,
        // Reading: still a Tab stop (to select and copy the value), so the focus stays visible as an outline.
        // No border. The 4px padding (so the rounded corner does not clip the first letter) is taken back by a negative margin and a wider box: the text stays flush with the label, its capitals at the label → value distance
        // (globals.css «Label → value while reading»).
        // Full height, no inner scroll: the pane already scrolls, a second scrollbar inside it hid the text.
        viewMode &&
          'min-h-0 max-h-none overflow-visible border-0 bg-transparent -mx-1 -my-0.5 w-[calc(100%+0.5rem)] max-w-none px-1 py-0.5 focus-visible:bg-transparent focus-visible:border-transparent focus-visible:ring-0 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring rounded-md placeholder:text-transparent'
      )}
      {...props}
    />
  )
}

export { Textarea }
