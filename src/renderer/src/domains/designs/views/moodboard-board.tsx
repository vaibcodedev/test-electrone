import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { DndContext } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable'
import { ArrowLeft, Plus } from 'lucide-react'
import type { MoodboardDetails } from '@shared/domain/designs'
import { useApiMutation } from '@/api/query'
import { useFileDrop, usePastedFiles } from '@/hooks/ui/use-file-drop'
import { Page, PageBody } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { RecordActions } from '@/components/common/record/record-actions'
import { RecordMode } from '@/components/common/record/record-mode'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { LinksPanel } from '@/components/common/record/links-panel'
import { MentionsPanel } from '@/components/common/record/mentions-panel'
import { Button } from '@/components/ui/button'
import { DropOverlay } from '../components/drop-overlay'
import { PickImagesButton } from '../components/pick-images-button'
import { DesignDialog } from '../components/design-dialog'
import { SortableDesign } from '../components/moodboard/sortable-design'
import { AddDesignsDialog } from '../components/moodboard/add-designs-dialog'
import { BoardHeader } from '../components/moodboard/board-header'
import { useImportPreview } from '../hooks/use-import-preview'
import { useWrapGrid } from '../hooks/use-wrap-grid'
import { useImportImages } from '../hooks/use-import-images'
import { useBoardDesigns } from '../hooks/use-board-designs'
import { useBoardFields } from '../hooks/use-board-fields'
import { isMediaFile } from '../model/media'

/** An open moodboard: its header and links beside a sortable grid of designs; files dropped here join it. */
export function MoodboardBoard({ board }: { board: MoodboardDetails }): ReactElement | null {
  const navigate = useNavigate()
  const remove = useApiMutation('moodboards', 'remove', {
    successMessage: 'Добірку переміщено в кошик — дизайни залишилися в галереї',
    trashUndo: 'moodboard'
  })
  const addDesigns = useApiMutation('moodboards', 'addDesigns', { silent: true })
  const add = (designIds: string[]): Promise<unknown> =>
    addDesigns.mutateAsync({ moodboardId: board.id, designIds })
  const fields = useBoardFields(board)
  const [pickerOpen, setPickerOpen] = useState(false)
  const mode = useRecordMode(board.id, 'moodboard')
  const close = (): void => void navigate('/designs')
  // A design opens over the board (the gallery's dialog), ?open= like everywhere; the board stays underneath.
  const [openDesign, setOpenDesign] = useOpenParam()
  const { gridRef, headerRef, asideRef, gridStyle, headerStyle, asideStyle, mainStyle } =
    useWrapGrid()
  const { order, byId, dndProps, dragged, removeFromBoard } = useBoardDesigns(board, add)

  const { importSources, busy } = useImportImages(async (created) => {
    await add(created.map((d) => d.id))
  })
  const { isOver, props } = useFileDrop((s) => void importSources(s), { accept: isMediaFile })
  // Ctrl+V asks first, with the picture shown (like «З буфера» in the gallery); a drop is instant.
  const preview = useImportPreview(importSources, 'Додати в добірку')
  usePastedFiles((files) => void preview.fromFiles(files))
  const empty = order.length === 0

  return (
    <Page>
      <div {...props} className="relative flex min-h-0 flex-1 flex-col">
        <DropOverlay show={isOver} label="Відпустіть, щоб додати в добірку" />
        <RecordMode mode={mode}>
          {/* Fixed: the way back, the board's actions and adding designs. Everything else scrolls with the grid —
              a long list of links used to grow this header until the grid had no room and nothing scrolled. */}
          <div className="flex items-center gap-2 px-8 pt-6 pb-3">
            {/* The same exit as ✕: asks about unsaved changes, an untouched new board isn't kept. */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (mode.confirmClose ? mode.confirmClose(close) : close())}
            >
              <ArrowLeft /> Галерея
            </Button>
            {/* The record header of every editor: pin, trash (restorable, so no question), edit, ✕ — Esc closes. */}
            <RecordActions
              className="flex-1"
              entity={{ type: 'moodboard', id: board.id }}
              mode={mode}
              extra={
                // Quick actions: they fill the board and work in both modes. The slot makes N press «Додати
                // дизайни»; it sits here, not on the whole header, so N never finds «Зберегти» while editing.
                <div data-slot="page-header" className="flex shrink-0 gap-2">
                  <PickImagesButton
                    onSources={(s) => void importSources(s)}
                    label="Завантажити"
                    disabled={busy}
                  />
                  <Button variant="lime" onClick={() => setPickerOpen(true)}>
                    <Plus /> Додати дизайни
                  </Button>
                </div>
              }
              onDelete={() => {
                remove.mutate(board.id)
                close()
              }}
              onClose={close}
            />
          </div>
          <PageBody>
            {/* One grid for the header, the aside and the designs: the designs flow around the aside (useWrapGrid). */}
            <DndContext {...dndProps}>
              <div
                ref={gridRef}
                className="grid grid-flow-row-dense items-start gap-3 pt-2"
                style={gridStyle}
              >
                <BoardHeader
                  ref={headerRef}
                  style={headerStyle}
                  fields={fields}
                  editing={mode.editing}
                  tags={board.tags}
                />
                {/* The record aside's column: «Зв’язати» next to its label; long lists fold to five. A link made
                    from a bookmark or a design shows here too. */}
                <aside
                  ref={asideRef}
                  className="flex min-w-0 flex-col gap-6 px-1 pb-3"
                  style={asideStyle}
                >
                  <LinksPanel entity={{ type: 'moodboard', id: board.id }} />
                  <MentionsPanel entity={{ type: 'moodboard', id: board.id }} />
                </aside>
                {empty ? (
                  <div style={mainStyle}>
                    <EmptyState
                      illustration="paint-kit"
                      title="Добірка порожня"
                      hint="Додайте дизайни з галереї або перетягніть картинки просто сюди."
                      cta={{
                        label: 'Додати дизайни',
                        icon: Plus,
                        onClick: () => setPickerOpen(true)
                      }}
                    />
                  </div>
                ) : (
                  <SortableContext items={order} strategy={rectSortingStrategy}>
                    {order.map((id) => {
                      const d = byId.get(id)
                      if (!d) return null
                      return (
                        <SortableDesign
                          key={id}
                          design={d}
                          board={{ id: board.id, title: board.title }}
                          onOpen={() => {
                            if (!dragged.current) setOpenDesign(id)
                          }}
                          onRemove={() => removeFromBoard(id)}
                        />
                      )
                    })}
                  </SortableContext>
                )}
              </div>
            </DndContext>
          </PageBody>
        </RecordMode>
      </div>
      {preview.dialog}
      <DesignDialog
        id={openDesign}
        ids={order}
        onOpen={setOpenDesign}
        onClose={() => setOpenDesign(null)}
      />
      <AddDesignsDialog open={pickerOpen} onOpenChange={setPickerOpen} board={board} />
    </Page>
  )
}
