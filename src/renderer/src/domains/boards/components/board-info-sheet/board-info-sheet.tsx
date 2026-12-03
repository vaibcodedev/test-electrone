import type { ReactElement } from 'react'
import type { Board, BoardPatch } from '@shared/domain/boards'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { MarkdownField } from '@/components/common/editor/markdown'
import { TagsSection } from '@/components/common/record/tags'
import { LinksPanel } from '@/components/common/record/links-panel'
import { MentionsPanel } from '@/components/common/record/mentions-panel'
import { AttachmentsPanel } from '@/components/common/record/attachments'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { BOARD_LIMITS } from '../../model/constants'

/** «Про дошку»: the board's description, tags, links and files in a side sheet. */
export function BoardInfoSheet({
  board,
  open,
  onOpenChange
}: {
  board: Board
  open: boolean
  onOpenChange: (o: boolean) => void
}): ReactElement {
  const update = useApiMutation('boards', 'update')
  const patch = (p: BoardPatch): void => update.mutate({ id: board.id, patch: p })
  const [description, setDescription] = useAutosave(board.description, (d) =>
    patch({ description: d })
  )
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-6 sm:max-w-120">
        <SheetTitle className="font-display text-heading">Про дошку</SheetTitle>
        <SheetDescription className="text-caption">Опис, мітки, зв’язки й файли.</SheetDescription>
        <div className="mt-5 flex flex-col gap-6">
          <MarkdownField
            label="Опис"
            value={description}
            onChange={setDescription}
            placeholder="Мета, посилання, домовленості…"
            maxLength={BOARD_LIMITS.description}
            minHeight="160px"
          />
          <TagsSection
            value={board.tags}
            onChange={(tagIds) => patch({ tagIds })}
            entity={{ type: 'board', id: board.id }}
          />
          <LinksPanel entity={{ type: 'board', id: board.id }} />
          <MentionsPanel entity={{ type: 'board', id: board.id }} />
          <AttachmentsPanel entity={{ type: 'board', id: board.id }} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
