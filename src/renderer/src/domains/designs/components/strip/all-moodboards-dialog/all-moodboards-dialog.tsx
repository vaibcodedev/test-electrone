import type { ReactElement } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { MoodboardSearch } from '../moodboard-search'

/**
 * Every moodboard in a searchable grid — the way to any board that didn't fit in the row over the gallery.
 * No «Нова добірка» here: the row has it, two buttons of one name on one screen confused the choice.
 */
export function AllMoodboardsDialog({
  open,
  onOpenChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-4 sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-display text-heading">Усі добірки</DialogTitle>
          <DialogDescription>Спершу обрані, далі — нещодавно змінені.</DialogDescription>
        </DialogHeader>
        <MoodboardSearch onOpen={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
