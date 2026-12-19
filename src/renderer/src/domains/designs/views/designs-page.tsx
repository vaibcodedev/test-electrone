import { useCallback, useMemo, type ReactElement } from 'react'
import { Clipboard, Image } from 'lucide-react'
import { useApi, useInfiniteApi, useApiMutation, type ItemOf } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { NoResults } from '@/components/common/feedback/no-results'
import { useFileDrop, usePastedFiles } from '@/hooks/ui/use-file-drop'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { Button } from '@/components/ui/button'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { Confirm } from '@/components/common/feedback/confirm'
import { trashQuestion, useDeleteQuestion } from '@/hooks/record/use-delete-question'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { TILES } from '../model/skeleton'
import { DesignDialog } from '../components/design-dialog'
import { DropOverlay } from '../components/drop-overlay'
import { PickImagesButton } from '../components/pick-images-button'
import { MoodboardStrip } from '../components/strip/moodboard-strip'
import { DesignTile } from '../components/gallery/design-tile'
import { GalleryFilters } from '../components/gallery/gallery-filters'
import { useDesignFilters } from '../hooks/use-design-filters'
import { useImportImages } from '../hooks/use-import-images'
import { useImportPreview } from '../hooks/use-import-preview'
import { ImportPreviewDialog } from '../components/import-preview-dialog'
import { usePaletteBackfill } from '../hooks/use-palette-backfill'
import { isMediaFile } from '../model/media'
import { ADD_HINT } from '../model/labels'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

/** Stable empty palette (a fresh `[]` per render would draw the filter row again). */
const NO_PALETTE: string[] = []

export function DesignsPage(): ReactElement | null {
  const [open, setOpen] = useOpenParam()
  const filters = useDesignFilters()
  const { search, kind, color, tagId, favorite } = filters

  const q = useDebounced(search.trim())
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi(
    'designs',
    'list',
    { search: q || undefined, kind, color, tagId, favorite: favorite || undefined },
    { pageSize: 60, empty: baseEmpty }
  )
  const { data: palette = NO_PALETTE } = useApi('designs', 'palette')
  // Quick delete from the tile: a question only when files go along, «Скасувати» in the toast brings it back.
  const { mutate: remove, isPending: removing } = useApiMutation('designs', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Дизайн переміщено в кошик', { type: 'design', id })
  })
  const { ask, confirm } = useDeleteQuestion()
  const { importSources, busy } = useImportImages((created) => {
    if (created.length === 1) setOpen(created[0].id)
  })
  const { isOver, props } = useFileDrop((s) => void importSources(s), { accept: isMediaFile })
  // Ctrl+V and «З буфера» show what is about to be added first; a drop is instant (the person sees it).
  const preview = useImportPreview(importSources, 'Додати в галерею')
  const { fromClipboard, fromFiles } = preview
  usePastedFiles((files) => void fromFiles(files))
  usePaletteBackfill(list.items)

  const galleryEmpty = !list.isLoading && !list.items.length && !filters.filtered

  // Kept between renders: opening a design (a dialog over the gallery, ?open=) draws no tile again.
  const renderTile = useCallback(
    (d: ItemOf<'designs', 'list'>): ReactElement => (
      <DesignTile
        design={d}
        onOpen={() => setOpen(d.id)}
        onRemove={() => ask(trashQuestion({ type: 'design', id: d.id }), () => remove(d.id))}
        removing={removing}
      />
    ),
    [ask, remove, removing, setOpen]
  )

  // The header keeps its elements between renders: opening a design does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <Button variant="soft" disabled={busy} onClick={() => void fromClipboard()}>
          <Clipboard /> З буфера
        </Button>
        <PickImagesButton
          onSources={(s) => void importSources(s)}
          label="Завантажити"
          variant="lime"
          disabled={busy}
          hint={galleryEmpty ? undefined : ADD_HINT}
        />
      </>
    ),
    [busy, fromClipboard, galleryEmpty, importSources]
  )
  const bands = useMemo(
    () => (
      <>
        {/* Boards don't follow the gallery filters; with neither boards nor designs it hides itself. */}
        <MoodboardStrip galleryEmpty={galleryEmpty} />
        {/* An empty gallery has nothing to filter: no row of filters over «Галерея порожня». */}
        {!galleryEmpty && <GalleryFilters filters={filters} palette={palette} />}
      </>
    ),
    [filters, galleryEmpty, palette]
  )

  return (
    <Page className="relative">
      <div {...props} className="flex min-h-0 flex-1 flex-col">
        <DropOverlay show={isOver} />
        <PageHeader
          title="Галерея"
          // Only over an empty gallery (docs/design-system.md §10, compact headers): with designs the same words are
          // the «Завантажити» tooltip, and the designs start a line higher.
          subtitle={galleryEmpty ? ADD_HINT : undefined}
          actions={actions}
        >
          {bands}
        </PageHeader>
        <PageBody className="flex min-h-0 flex-col">
          {!list.isLoading && list.items.length === 0 ? (
            filters.filtered ? (
              <NoResults
                icon={Image}
                hint={noResultsHint(search, filters.narrowed)}
                onReset={filters.reset}
              />
            ) : (
              <EmptyState
                illustration="picture"
                title="Галерея порожня"
                hint="Скриншоти сайтів, лендингів і магазинів — щоб брати з них кольори й ідеї."
                // A file picker, not a plain click: hence `action` with the picker button, soft like any cta.
                action={
                  <PickImagesButton
                    onSources={(s) => void importSources(s)}
                    label="Завантажити"
                    disabled={busy}
                  />
                }
              />
            )
          ) : (
            /* Uniform 4:3 thumbnails (object-cover) so rows can be virtualized; the full image is in the dialog. */
            <VirtualGrid
              className="-ml-1 -mr-3 px-1"
              items={list.items}
              loading={list.isLoading}
              getKey={(d) => d.id}
              // The design opens in a dialog over the gallery, so the grid keeps its full width.
              minColumnWidth={TILES.minColumnWidth}
              rowHeight={TILES.rowHeight}
              gap={TILES.gap}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              renderItem={renderTile}
            />
          )}
        </PageBody>
      </div>
      <ImportPreviewDialog {...preview.dialog} />
      <DesignDialog
        id={open}
        ids={list.items.map((d) => d.id)}
        onOpen={setOpen}
        onClose={() => setOpen(null)}
      />
      {confirm && <Confirm {...confirm} />}
    </Page>
  )
}
