import { useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import { Check, LayoutGrid, Plus } from 'lucide-react'
import type { Moodboard } from '@shared/domain/designs'
import { useApi, useApiMutation } from '@/api/query'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { QuickCreate } from '@/components/common/record/quick-create'
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandSeparator
} from '@/components/ui/command'

/**
 * Popover: add a design to one of the moodboards (or a new one, named first: no empty «Нова добірка»); a board that
 * has it already takes it out.
 */
export function AddToMoodboard({ designId }: { designId: string }): ReactElement {
  const [open, setOpen] = useState(false)
  // «Нова добірка» pressed: the name field in place of the list, until the board is made or the popover closes.
  const [naming, setNaming] = useState(false)
  // `contains` comes from the server: the tick survives reopening the pane, not just this session.
  const { data: boards = [], isLoading } = useApi(
    'moodboards',
    'list',
    { designId },
    { enabled: open }
  )
  const add = useApiMutation('moodboards', 'addDesigns')
  const takeOut = useApiMutation('moodboards', 'removeDesign')
  const create = useApiMutation('moodboards', 'create', { openInEdit: false })
  // Failures are toasted by the mutations; the awaits below only stop on them.
  const addTo = async (board: Pick<Moodboard, 'id' | 'title'>): Promise<void> => {
    await add.mutateAsync({ moodboardId: board.id, designIds: [designId] })
    toast.success(`Дизайн додано в «${board.title}»`)
  }
  const toggle = async (board: Moodboard): Promise<void> => {
    if (add.isPending || takeOut.isPending) return
    if (!board.contains) return addTo(board)
    await takeOut.mutateAsync({ moodboardId: board.id, designId })
    toast.success(`Дизайн прибрано з «${board.title}»`)
  }
  const addToNew = async (title: string): Promise<{ id: string }> => {
    const board = await create.mutateAsync({ title })
    await addTo(board)
    return board
  }
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setNaming(false)
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="soft" size="sm">
          <LayoutGrid /> У добірку
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 rounded-2xl p-0">
        {naming ? (
          <div className="p-2">
            <QuickCreate
              label="Нова добірка"
              placeholder="Нова добірка: назва й Enter"
              pending={create.isPending || add.isPending}
              create={addToNew}
              autoFocus
              onCreated={() => setNaming(false)}
            />
          </div>
        ) : (
          <Command>
            <CommandList>
              {/* Not CommandEmpty: cmdk shows it only when nothing matches, and «Нова добірка» below always does —
                the phrase never appeared. Hidden while loading, so it doesn't flash before the boards arrive. */}
              {!isLoading && boards.length === 0 && (
                <p
                  data-slot="no-moodboards"
                  className="px-2 py-1.5 text-caption text-muted-foreground"
                >
                  Добірок поки немає.
                </p>
              )}
              {boards.length > 0 && (
                <CommandGroup heading="Добірки">
                  {boards.map((b) => (
                    <CommandItem
                      key={b.id}
                      value={`${b.title}-${b.id}`}
                      onSelect={() => void toggle(b).catch(() => undefined)}
                    >
                      {/* One marker slot: a colour dot and the board icon keep the titles on one line. A board without
                        its own colour gets the neutral icon, not a row of lime dots. */}
                      <span className="grid size-4 shrink-0 place-items-center">
                        {b.color ? (
                          <span className="size-2.5 rounded-full" style={{ background: b.color }} />
                        ) : (
                          <LayoutGrid className="size-4 text-muted-foreground" />
                        )}
                      </span>
                      <span className="flex-1 truncate">{b.title}</span>
                      {b.contains ? (
                        <>
                          <Check className="size-4" aria-hidden />
                          <span className="sr-only">(вже в добірці)</span>
                        </>
                      ) : (
                        <span className="text-meta text-muted-foreground">{b.itemCount}</span>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
              {/* cmdk shows a separator whenever the search is empty: with no boards it hung alone on top. */}
              {boards.length > 0 && <CommandSeparator />}
              <CommandGroup>
                <CommandItem
                  value="__new__"
                  disabled={create.isPending}
                  onSelect={() => setNaming(true)}
                >
                  <Plus /> Нова добірка
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        )}
      </PopoverContent>
    </Popover>
  )
}
