import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { QuickCreate } from '@/components/common/record/quick-create'
import type { NewMoodboard } from '../../../hooks/use-moodboards'

/**
 * «+ Нова добірка»: a name field opens under it, Enter creates the board and opens it — no empty «Нова добірка»
 * before that (saveModel 'auto'). Soft, not lime: N on this page presses «Завантажити», the screen's one lime button.
 */
export function NewMoodboardButton({ create, pending, open }: NewMoodboard): ReactElement {
  const [shown, setShown] = useState(false)
  return (
    <Popover open={shown} onOpenChange={setShown}>
      <PopoverTrigger asChild>
        <Button variant="soft" size="sm" className="ml-auto shrink-0">
          <Plus /> Нова добірка
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        <QuickCreate
          label="Нова добірка"
          placeholder="Нова добірка: назва й Enter"
          pending={pending}
          create={create}
          autoFocus
          onCreated={(id) => {
            setShown(false)
            open(id)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
