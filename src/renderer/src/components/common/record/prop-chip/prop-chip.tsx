import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TextField } from '@/components/common/form/text-field'

/**
 * A short text property of a record that saves itself, as a chip in the row under its title («Де  Electron,
 * Tailwind»). Pressed, a small field opens and saves as it is typed; Enter or a click away closes it. Empty — a
 * «+ Де» chip. A long value is cut with «…» (the whole of it in the field and in the tooltip).
 */
export function PropChip({
  label,
  value,
  onSave,
  placeholder,
  maxLength
}: {
  label: string
  value: string
  onSave: (v: string) => void
  placeholder?: string
  maxLength?: number
}): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="soft"
          size="sm"
          className="max-w-full min-w-0"
          title={value || undefined}
          aria-label={value ? `${label}: ${value}` : `Додати: ${label}`}
        >
          {value ? (
            <>
              <span className="text-muted-foreground">{label}</span>
              <span className="min-w-0 truncate">{value}</span>
            </>
          ) : (
            <>
              <Plus /> {label}
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            setOpen(false)
          }
        }}
      >
        <TextField
          label={label}
          value={value}
          onSave={onSave}
          placeholder={placeholder}
          maxLength={maxLength}
        />
      </PopoverContent>
    </Popover>
  )
}
