import { useCallback, useMemo, useState } from 'react'
import { useUrlParams } from '@/hooks/nav/use-url-params'
import {
  isBuiltinSituation,
  PURPOSE_LABEL,
  situationLabel,
  TEMPLATE_DIRECTIONS,
  TEMPLATE_SITUATIONS,
  type MessageTemplate,
  type TemplateDirection
} from '@shared/domain/freelance'
import { naturalCompare } from '@shared/natural-sort'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, type ItemOf } from '@/api/query'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualList } from '@/components/common/data/virtual-list'
import { capitalize } from '@/lib/format/format'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { Segmented } from '@/components/common/form/segmented'
import { ListItem } from '@/components/common/data/list-item'
import { TagDot } from '@/components/common/record/tags'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { bindMenu } from '@/components/common/record-menu'
import { TEMPLATE_ROWS } from '../model/skeleton'
import { templateMenu } from '../model/template-menu'
import { templateJson } from '../model/template-json'
import { PURPOSE_COLOR } from '../model/purpose-colors'
import { directionOptions, situationCounts } from '../model/direction-options'
import { SituationFilter } from '../components/templates/situation-filter'
import { CopyTemplateDialog } from '../components/templates/copy-template-dialog'
import { TemplateDetail } from '../components/templates/template-detail'
import { TemplateRow } from '../components/templates/template-row'

/** «Усі» of the direction switch: in the URL it is no `purpose` at all. */
const ALL_DIRECTIONS = 'all'

/** Stable empty list while the templates load. */
const NO_TEMPLATES: MessageTemplate[] = []

export function TemplatesPage(): React.ReactElement {
  const [open, setOpen] = useOpenParam()
  // In the URL: other pages link to «?purpose=jobs&situation=follow_up» and the like.
  const [params, setParams] = useUrlParams()
  const rawPurpose = params.get('purpose')
  const direction = TEMPLATE_DIRECTIONS.find((d) => d === rawPurpose)
  // A built-in key or the person's own situation, as stored.
  const situation = params.get('situation')?.trim() || undefined
  const setFilter = useCallback(
    (next: { purpose?: TemplateDirection | null; situation?: string | null }): void =>
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev)
          for (const [key, v] of Object.entries(next)) {
            if (v === undefined) continue
            if (v) p.set(key, v)
            else p.delete(key)
          }
          return p
        },
        { replace: true }
      ),
    [setParams]
  )
  const setSituation = useCallback(
    (v: string | undefined): void => setFilter({ situation: v ?? null }),
    [setFilter]
  )
  const [search, setSearch] = useState('')
  const term = useDebounced(search.trim())
  // Full list feeds the counters and the open template; the column pages from the server.
  const { data: all = NO_TEMPLATES, isLoading: allLoading } = useApi('templates', 'list', {})
  const query = useMemo(
    () => ({ situation, purpose: direction, search: term || undefined }),
    [situation, direction, term]
  )
  const list = useInfiniteApi('templates', 'list', query)
  // Created from a typed title only (saveModel 'auto'): no empty «Новий шаблон» in the list.
  const { mutateAsync: create, isPending: creating } = useApiMutation('templates', 'create', {
    openInEdit: false
  })
  const current = all.find((t) => t.id === open)
  const filtered = !!search.trim() || !!situation || !!direction
  const filterHint = [
    search.trim() && `За запитом «${search.trim()}»`,
    situation && `у ситуації «${situationLabel(situation)}»`,
    direction && `у напрямку «${PURPOSE_LABEL[direction]}»`
  ]
    .filter(Boolean)
    .join(' ')

  // «Скопіювати…» from a row's menu: one dialog for the page (the menu is gone by the time it opens). The
  // template is kept after closing, so the dialog fades out with its text.
  const [copying, setCopying] = useState<MessageTemplate | null>(null)
  const [copyOpen, setCopyOpen] = useState(false)
  const showSituation = !situation
  // Kept between renders: opening another record draws again only the two rows whose `active` changed.
  const renderItem = useCallback(
    (t: ItemOf<'templates', 'list'>, active: boolean): React.ReactElement => (
      <ListItem
        active={active}
        onClick={() => setOpen(t.id)}
        menu={bindMenu(templateMenu, t, {
          onOpen: () => setOpen(t.id),
          onCopy: () => {
            setCopying(t)
            setCopyOpen(true)
          }
        })}
      >
        <TemplateRow t={t} active={active} showSituation={showSituation} />
      </ListItem>
    ),
    [setOpen, showSituation]
  )
  // Built-in situations in their order, then the person's own ones alphabetically; the chosen one always stays.
  // Only those with templates under the direction (or the chosen one) are offered.
  const situationOptions = useMemo(() => {
    const counts = situationCounts(all, direction)
    const own = [
      ...new Set(all.map((t) => t.situation).filter((s) => !isBuiltinSituation(s)))
    ].sort(naturalCompare)
    return [...new Set<string>([...TEMPLATE_SITUATIONS, ...own, ...(situation ? [situation] : [])])]
      .map((s) => ({ value: s, count: counts.get(s) ?? 0 }))
      .filter((o) => o.count > 0 || o.value === situation)
  }, [all, direction, situation])
  // Templates without «Для чого» come only from a main older than the field (dev before a restart): it ignores the
  // direction too, so the switch would show zeros and filter nothing — it is not offered then.
  const directions = useMemo(
    () => (all.some((t) => t.purpose) || direction ? directionOptions(all, direction) : []),
    [all, direction]
  )
  // A situation with no templates in the new direction goes with it: the filter would not offer it there.
  const setDirection = useCallback(
    (d: TemplateDirection | undefined): void =>
      setFilter({
        purpose: d ?? null,
        situation: situation && !situationCounts(all, d).get(situation) ? null : undefined
      }),
    [setFilter, situation, all]
  )

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <CopyJsonButton
          what="Шаблони"
          disabled={!list.items.length}
          // The whole filtered list, fetched on click — not just the pages loaded so far.
          getData={async () => (await api.templates.list(query)).map(templateJson)}
        />
        <ImportButton kind="template" onImported={(id) => id && setOpen(id)} />
      </>
    ),
    [list.items.length, query, setOpen]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        emptyBase={!(allLoading || all.length > 0 || search || situation || direction)}
        add={
          <QuickCreate
            label="Новий шаблон"
            placeholder="Новий шаблон: назва й Enter"
            pending={creating}
            create={(title) =>
              // Under a direction a new template is of it; otherwise main derives it from the situation.
              create({
                title,
                situation: situation ?? (direction === 'jobs' ? 'cover_letter' : 'proposal'),
                purpose: direction
              })
            }
            onCreated={setOpen}
          />
        }
        // Two steps in one row: first for what, then the situation of that direction.
        chips={
          <>
            {directions.length > 0 && (
              <Segmented
                label="Для чого"
                value={direction ?? ALL_DIRECTIONS}
                onChange={(v) =>
                  setDirection(v === ALL_DIRECTIONS ? undefined : (v as TemplateDirection))
                }
                options={[
                  { value: ALL_DIRECTIONS, label: 'Усі', count: all.length },
                  ...directions.map(({ value, count }) => ({
                    value,
                    label: (
                      <>
                        <TagDot color={PURPOSE_COLOR[value]} />
                        {PURPOSE_LABEL[value]}
                      </>
                    ),
                    count
                  }))
                ]}
              />
            )}
            <SituationFilter value={situation} options={situationOptions} onChange={setSituation} />
          </>
        }
        trailing={
          <SearchInput value={search} onChange={setSearch} placeholder="Шукати в шаблонах" />
        }
      />
    ),
    [
      all.length,
      allLoading,
      create,
      creating,
      direction,
      directions,
      search,
      setDirection,
      setOpen,
      setSituation,
      situation,
      situationOptions
    ]
  )
  return (
    <Page>
      {copying && (
        <CopyTemplateDialog template={copying} open={copyOpen} onOpenChange={setCopyOpen} />
      )}
      <PageHeader
        title="Шаблони"
        subtitle="Готові тексти для замовлень і вакансій: відгуки, листи, відповіді."
        actions={actions}
      >
        {/* Nothing to filter or search on an empty base: only the field stays, the filters come with the first
            template. While the list loads the row stays (the skeleton has it). */}
        {toolbar}
      </PageHeader>
      <PageBody className="flex min-h-0 flex-col">
        <MasterDetail
          list={
            <VirtualList
              className="-ml-1 -mr-3 px-1"
              activeKey={open}
              items={list.items}
              loading={list.isLoading}
              getKey={(t) => t.id}
              estimateSize={TEMPLATE_ROWS.height}
              gap={TEMPLATE_ROWS.gap}
              hasMore={list.hasMore}
              loadingMore={list.loadingMore}
              onLoadMore={list.loadMore}
              empty={
                !list.isLoading &&
                (filtered ? (
                  <NoResults
                    hint={`${capitalize(filterHint)} шаблонів немає.`}
                    onReset={() => {
                      setSearch('')
                      setFilter({ purpose: null, situation: null })
                    }}
                  />
                ) : (
                  <EmptyState
                    illustration="chat-text"
                    title="Шаблонів поки немає"
                    hint="Збережіть вдалий відгук чи відповідь клієнтові: назва в полі вище й Enter, а текст — у шаблоні."
                  />
                ))
              }
              renderItem={renderItem}
            />
          }
          detail={
            current ? (
              <TemplateDetail key={current.id} t={current} onClose={() => setOpen(null)} />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
