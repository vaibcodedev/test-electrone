import { useCallback, useMemo, useState, type ReactElement } from 'react'
import type { WordStage } from '@shared/domain/english'
import { BookOpenCheck, Languages } from 'lucide-react'
import { api } from '@/api/client'
import { useApi, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { plural } from '@/lib/format/format'
import { VirtualGrid } from '@/components/common/data/virtual-list'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { NoResults } from '@/components/common/feedback/no-results'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { Page, PageHeader } from '@/components/layouts/page'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { Button } from '@/components/ui/button'
import { ImportDialog } from '@/components/common/data/import-dialog'
import { noResultsHint } from '@/components/common/data/filter-helpers'
import { TILES } from '../model/skeleton'
import { AddWordForm } from '../components/add-word-form'
import { WordDetail } from '../components/word/word-detail'
import { WordRow } from '../components/word-row'
import { ImportWordsDialog } from '../components/import-words-dialog'
import { RuleDialog } from '../components/rule-dialog'
import { TodayPanel } from '../components/today/today-panel'
import { TodayPanelSkeleton } from '../components/today/today-panel-skeleton'
import { TrainingSettings } from '../components/training-settings'
import { ImportMenu } from '../components/list/import-menu'
import { WordFilters } from '../components/list/word-filters'
import { useWordFilters } from '../hooks/use-word-filters'
import { wordJson } from '../model/word-form'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'
import { useDelayedData } from '@/hooks/ui/use-skeleton'

/** Stable empty stage counters while the stats load. */
const NO_STAGES: Partial<Record<WordStage, number>> = {}

export function EnglishPage(): ReactElement {
  const [open, setOpen] = useOpenParam()
  const [dialog, setDialog] = useState<'json' | 'file' | 'rule' | null>(null)
  const filters = useWordFilters()
  const { search, stage, kind, tagId, favorite, filtered } = filters

  const { data: stats, dataUpdatedAt: statsUpdatedAt } = useApi('english', 'stats')
  const shownStats = useDelayedData(stats)
  // The dashboard (loaded with the window) already knows if there are words: an empty dictionary gets no stub.
  const { data: dash } = useApi('app', 'dashboard')
  const q = useDebounced(search.trim())
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi(
    'english',
    'list',
    {
      search: q || undefined,
      stage,
      kind,
      tagId,
      favorite: favorite || undefined
    },
    { empty: baseEmpty }
  )
  const openRecord = useInPlaceApi('english', 'get', open ?? '', { enabled: !!open })
  const openWord = openRecord.data

  // The clock is the time of the last fetch: render stays pure, every row of a list reads «due» against the
  // same moment, and it moves on after each add, review and refresh (a word added a second ago is due today).
  const now = Math.max(list.dataUpdatedAt, statsUpdatedAt)
  const showKind = !kind
  // Kept between renders: opening another word draws again only the two tiles whose `active` changed.
  const renderItem = useCallback(
    (w: ItemOf<'english', 'list'>, active: boolean): ReactElement => (
      <WordRow
        word={w}
        active={active}
        now={now}
        showKind={showKind}
        onOpen={() => setOpen(active ? null : w.id)}
      />
    ),
    [now, showKind, setOpen]
  )

  const total = stats?.total ?? 0
  const hasWords = total > 0
  // The dictionary's size beside the title (one line less above the list); an empty one shows no «0».
  const title = useMemo(
    () =>
      hasWords ? (
        <>
          Англійська{' '}
          {/* Proportional digits: tabular ones in the display face spread «11» into «1 1». */}
          <span aria-hidden className="whitespace-nowrap text-muted-foreground">
            {total}
          </span>
          <span className="sr-only">{`, ${total} ${plural(total, ['слово', 'слова', 'слів'])}`}</span>
        </>
      ) : (
        'Англійська'
      ),
    [hasWords, total]
  )

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        {hasWords && (
          <CopyJsonButton
            what="Слова"
            disabled={!stats?.total}
            // Every word under the current filters, not just the pages loaded into the list; the fields
            // are the editable ones and tags, the shape the JSON import takes.
            getData={async () =>
              (await api.english.list({ search: q || undefined, stage, kind, tagId })).map(wordJson)
            }
          />
        )}
        <ImportMenu onPick={setDialog} />
        {/* Together: a narrow header wraps them as a pair, never the settings icon alone. */}
        <span className="flex items-center gap-2">
          <Button variant="soft" onClick={() => setDialog('rule')}>
            <BookOpenCheck /> Правило
          </Button>
          <TrainingSettings />
        </span>
      </>
    ),
    [hasWords, kind, q, stage, stats?.total, tagId]
  )
  const byStage = stats?.byStage ?? NO_STAGES
  const englishTotal = dash?.english.total
  const toolbar = useMemo(
    () => (
      <>
        {/* One low row: today's goal, streak, totals, «Графік» and «Тренуватися»; an empty dictionary has nothing
            to train yet. While the stats load — its stub: the row arriving later pushed the form and the list down. */}
        {!shownStats
          ? englishTotal !== 0 && <TodayPanelSkeleton />
          : hasWords && <TodayPanel stats={shownStats} />}
        {/* The toolbar: the add-word field, then the filters. No filters over an empty dictionary (known at once from
            the menu's counts; otherwise they stay while the stats load: nothing jumps). A new word is always "new" and
            may not match the active filters: they are reset to show it instead of hiding it. */}
        <WordFilters
          add={<AddWordForm onAdded={filters.reset} />}
          emptyBase={!(stats ? hasWords || filtered : !baseEmpty)}
          filters={filters}
          byStage={byStage}
        />
      </>
    ),
    [shownStats, englishTotal, hasWords, filters, stats, filtered, baseEmpty, byStage]
  )
  return (
    <Page>
      <PageHeader title={title} actions={actions}>
        {toolbar}
      </PageHeader>

      <div className="flex min-h-0 flex-1 px-8 pb-6">
        <MasterDetail
          list={
            <VirtualGrid
              className="-ml-1 -mr-3 px-1"
              activeKey={open}
              items={list.items}
              loading={list.isLoading}
              getKey={(w) => w.id}
              minColumnWidth={TILES.minColumnWidth}
              stackBesideDetail
              rowHeight={TILES.rowHeight}
              gap={TILES.gap}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              empty={
                !list.isLoading &&
                (hasWords && filtered ? (
                  <NoResults
                    icon={Languages}
                    hint={noResultsHint(search, filters.narrowed)}
                    onReset={filters.reset}
                  />
                ) : (
                  <EmptyState
                    illustration="chat-bubble"
                    title="Словник порожній"
                    hint="Додайте слово з робочого листування у формі вище — воно одразу потрапить у повторення."
                  />
                ))
              }
              renderItem={renderItem}
            />
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : open && openWord ? (
              <WordDetail key={openWord.id} word={openWord} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </div>
      <ImportDialog
        kind="word"
        open={dialog === 'json'}
        onOpenChange={(o) => setDialog(o ? 'json' : null)}
        onImported={(id) => id && setOpen(id)}
      />
      <ImportWordsDialog
        open={dialog === 'file'}
        onOpenChange={(o) => setDialog(o ? 'file' : null)}
      />
      <RuleDialog
        open={dialog === 'rule'}
        onOpenChange={(o) => setDialog(o ? 'rule' : null)}
        onCreated={(id) => {
          filters.reset()
          setOpen(id)
        }}
      />
    </Page>
  )
}
