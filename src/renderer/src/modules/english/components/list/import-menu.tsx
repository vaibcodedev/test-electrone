import type { ReactElement } from 'react'
import { ChevronDown, FileJson, FileSpreadsheet, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'

/** «Імпорт ▾»: words from a CSV / Anki file or from JSON. */
export function ImportMenu({ onPick }: { onPick: (from: 'file' | 'json') => void }): ReactElement {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="soft">
          <Upload /> Імпорт <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuGroup>
          <DropdownMenuItem onSelect={() => onPick('file')}>
            <FileSpreadsheet /> З CSV або Anki…
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onPick('json')}>
            <FileJson /> З JSON…
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
