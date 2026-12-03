import { useMemo, useState, type ReactElement } from 'react'
import { Palette, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { distinctColors } from '../../../model/colors'

/** «Колір» filter in the filter row: a button like «Мітка», swatches in a popover, the chosen one on the button. */
export function ColorFilter({
  palette,
  value,
  onChange
}: {
  palette: string[]
  value: string | undefined
  onChange: (color: string | undefined) => void
}): ReactElement | null {
  const [open, setOpen] = useState(false)
  const colors = useMemo(() => distinctColors(palette), [palette])
  if (!colors.length) return null
  // Chosen = the neutral tint of a chosen tag (TagFilter): lime stays with the kind chips, the screen's filter.
  const chosen = value ? 'bg-foreground/12 font-medium hover:bg-foreground/16' : undefined
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <ButtonGroup>
        <PopoverTrigger asChild>
          <Button variant="soft" size="sm" className={chosen}>
            {value ? (
              <span
                className="size-3 rounded-full ring-1 ring-foreground/30"
                style={{ background: value }}
              />
            ) : (
              <Palette />
            )}
            Колір
          </Button>
        </PopoverTrigger>
        {value && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="soft"
                size="icon-sm"
                className={chosen}
                aria-label="Скинути колір"
                onClick={() => onChange(undefined)}
              >
                <X />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Скинути колір</TooltipContent>
          </Tooltip>
        )}
      </ButtonGroup>
      <PopoverContent align="start" className="w-auto rounded-2xl p-3">
        <div className="mb-2 text-caption text-muted-foreground">Дизайни, де є цей колір</div>
        <ToggleGroup
          type="single"
          spacing={1}
          value={value ?? ''}
          onValueChange={(v) => {
            onChange(v || undefined)
            setOpen(false)
          }}
          aria-label="Фільтр за кольором"
          className="grid grid-cols-8 gap-1.5"
        >
          {colors.map((c) => (
            <ToggleGroupItem
              key={c}
              value={c}
              size="xs"
              title={c}
              aria-label={c}
              className="size-8 min-w-8 p-0 hover:bg-transparent on:bg-transparent on:ring-2 on:ring-foreground on:ring-offset-2 on:ring-offset-popover"
            >
              <span
                className="size-7 rounded-full ring-1 ring-border transition-transform hover:scale-110"
                style={{ background: c }}
              />
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </PopoverContent>
    </Popover>
  )
}
