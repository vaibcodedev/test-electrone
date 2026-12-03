import { type ReactElement, useState } from 'react'
import { ArchiveRestore, Check, NotebookPen } from 'lucide-react'
import { useApi } from '@/api/query'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList
} from '@/components/ui/command'
import { weekLabel } from '../../model/week'

export function WeekArchive({
  current,
  onPick
}: {
  current: string
  onPick: (key: string) => void
}): ReactElement {
  const [open, setOpen] = useState(false)
  // Controlled highlight: cmdk would start on the first week, not on the one that is open.
  const [sel, setSel] = useState(current)
  const { data = [] } = useApi('review', 'list', undefined, { enabled: open })
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) setSel(current)
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="soft">
          <ArchiveRestore /> Архів
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="end">
        <Command value={sel} onValueChange={setSel}>
          <CommandList>
            <CommandEmpty>Минулих тижнів поки немає</CommandEmpty>
            <CommandGroup heading="Тижні">
              {data.map((w) => (
                <CommandItem
                  key={w.weekStart}
                  value={w.weekStart}
                  onSelect={() => {
                    onPick(w.weekStart)
                    setOpen(false)
                  }}
                  aria-current={w.weekStart === current || undefined}
                >
                  <span className="flex-1">{weekLabel(w.weekStart)}</span>
                  {w.hasNotes && <NotebookPen className="text-muted-foreground" />}
                  <Check aria-hidden className={cn(w.weekStart !== current && 'opacity-0')} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
