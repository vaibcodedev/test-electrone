import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Archive, ArchiveRestore, Info, LayoutTemplate, MoreHorizontal, Trash2 } from 'lucide-react'
import type { Board } from '@shared/domain/boards'
import { useAutosave } from '@/hooks/form/use-autosave'
import { useUi } from '@/stores/ui-store'
import { Segmented } from '@/components/common/form/segmented'
import { InlineTitle } from '@/components/common/record/inline-title'
import { RecordMode } from '@/components/common/record/record-mode'
import { PinButtons } from '@/components/common/record/pin-buttons'
import { EditToggle } from '@/components/common/record/detail-mode'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { Confirm } from '@/components/common/feedback/confirm'
import { trashQuestion, useDeleteQuestion } from '@/hooks/record/use-delete-question'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { BOARD_VIEWS } from '../../model/labels'
import type { BoardActions } from '../../model/actions'
import { BOARD_LIMITS, TITLE_EDIT_HINT } from '../../model/constants'
import { useBoardView } from '../../hooks/use-board-view'
import { useCardTemplates } from '../../hooks/use-card-templates'
import { BoardInfoSheet } from '../board-info-sheet'
import { BoardProjectLink } from '../board-project-link'
import { IconAction } from '@/components/common/actions/icon-action'

/** The board's title (view/edit), its view switch, pins, «Про дошку», the menu and «Редагувати». */
export function BoardHeader({
  board,
  actions
}: {
  board: Board
  /** The board's own requests (useBoardActions of the page). */
  actions: BoardActions
}): ReactElement {
  const navigate = useNavigate()
  const view = useBoardView()
  const setView = useUi((s) => s.setView)
  const [infoOpen, setInfoOpen] = useState(false)
  // Asked outside the ⋯ menu: an item that kept the menu open (preventDefault) left it standing under the question.
  // Asks when cards go along (the same question as the board tile's menu).
  const question = useDeleteQuestion()
  const [title, setTitle] = useAutosave(board.title, (t) => t.trim() && actions.rename(t.trim()))
  // Only the title follows view/edit: the kanban and the view switch work in any mode.
  const mode = useRecordMode(board.id, 'board')
  const templates = useCardTemplates()

  return (
    // Wraps: on a narrow page (the AI chat open, 960) the actions go under the name, which was squeezed to a letter;
    // 8px under it, not 16 — the kanban starts higher.
    <header className="flex flex-wrap items-start gap-x-4 gap-y-2 px-8 pt-6 pb-4">
      <RecordMode mode={mode}>
        <div className="min-w-0 flex-[1_1_14rem]">
          {/* Two lines while reading so a long name never pushes the kanban down; the whole name while editing. */}
          <InlineTitle
            value={title}
            onChange={setTitle}
            maxLength={BOARD_LIMITS.title}
            placeholder="Назва дошки"
            level={1}
            // Two lines kept even for a short name: the kanban starts at the same height on every board, and its
            // skeleton (BoardHeaderStub) is not taller or shorter than the header that replaces it.
            className={mode.editing ? undefined : 'line-clamp-2 min-h-[2lh]'}
          />
          {board.archived && (
            <Badge variant="outline" className="mt-2">
              Архів
            </Badge>
          )}
          {board.projectId && <BoardProjectLink projectId={board.projectId} />}
        </div>
      </RecordMode>
      <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2 pt-1">
        <Segmented
          value={view}
          onChange={(v) => setView('board', v)}
          label="Вигляд дошки"
          options={BOARD_VIEWS.map((v) => ({ value: v.value, label: v.label }))}
        />
        <PinButtons entity={{ type: 'board', id: board.id }} />
        {/* «Скасувати» of a title edit reverts the whole board row (description, tags, archive too), so those
            wait until the title is saved or cancelled. A disabled button gets no hover: the span holds the tooltip. */}
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={mode.editing ? 0 : undefined} className="inline-flex rounded-full">
              <Button
                variant="soft"
                size="icon-sm"
                aria-label="Про дошку"
                disabled={mode.editing}
                onClick={() => setInfoOpen(true)}
              >
                <Info />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {mode.editing ? TITLE_EDIT_HINT : 'Про дошку: опис, мітки, зв’язки, файли'}
          </TooltipContent>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <IconAction label="Меню дошки" variant="soft" size="icon-sm">
              <MoreHorizontal />
            </IconAction>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {/* Templates live on the board row, but «Скасувати» of a title edit never touches them. */}
            {templates && (
              <DropdownMenuItem onSelect={() => templates.manage()}>
                <LayoutTemplate /> Шаблони карток
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              disabled={mode.editing}
              onSelect={() => actions.setArchived(!board.archived)}
            >
              {board.archived ? <ArchiveRestore /> : <Archive />}
              <span className="flex min-w-0 flex-col">
                {board.archived ? 'Повернути з архіву' : 'В архів'}
                {mode.editing && <span className="text-meta">{TITLE_EDIT_HINT}</span>}
              </span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() =>
                question.ask(trashQuestion({ type: 'board', id: board.id }), actions.remove)
              }
            >
              <Trash2 /> Видалити дошку
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {question.confirm && <Confirm {...question.confirm} />}
        {/* Last, by the right edge (DS §8); cancelling a just-created board leaves its page for the list. */}
        <EditToggle mode={mode} onClose={() => navigate('/boards')} />
      </div>
      <BoardInfoSheet board={board} open={infoOpen} onOpenChange={setInfoOpen} />
    </header>
  )
}
