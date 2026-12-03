import { useMemo, useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import type { MoodboardDetails } from '@shared/domain/designs'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { designCount } from '../../../model/labels'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'
import { DesignPicker } from '../design-picker'

/** Multi-select picker of designs not yet in the board. */
function AddDesignsDialogForm({
  open,
  onOpenChange,
  board
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  board: MoodboardDetails
}): ReactElement {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const add = useApiMutation('moodboards', 'addDesigns')
  const inBoard = useMemo(() => new Set(board.designs.map((d) => d.id)), [board.designs])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 sm:max-w-220">
        <DialogHeader>
          <DialogTitle className="font-display text-heading">Додати в «{board.title}»</DialogTitle>
          <DialogDescription>
            Позначте дизайни з галереї — вони стануть у кінець добірки.
          </DialogDescription>
        </DialogHeader>
        <DesignPicker inBoard={inBoard} selected={selected} onSelectedChange={setSelected} />
        <DialogFooter>
          {/* Why «Додати» is inactive (DS §5). */}
          {!selected.size && (
            <span className="mr-auto self-center text-caption text-muted-foreground">
              Позначте дизайни
            </span>
          )}
          <Button variant="soft" onClick={() => onOpenChange(false)}>
            Скасувати
          </Button>
          <Button
            variant="lime"
            disabled={!selected.size || add.isPending}
            onClick={() =>
              add.mutate(
                { moodboardId: board.id, designIds: [...selected] },
                {
                  onSuccess: () => {
                    const n = selected.size
                    toast.success(n === 1 ? 'Дизайн додано в добірку' : `Додано ${designCount(n)}`)
                    setSelected(new Set())
                    onOpenChange(false)
                  }
                }
              )
            }
          >
            Додати {selected.size || ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Opens clean every time: created anew on each opening (freshOnOpen). */
export const AddDesignsDialog = freshOnOpen(AddDesignsDialogForm)
