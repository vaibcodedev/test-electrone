import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Dumbbell, MessageCircleQuestion } from 'lucide-react'
import { QUESTION_CATEGORIES, type QuestionCategory, type QuestionGroup } from '@shared/domain/jobs'
import { api } from '@/api/client'
import { useBaseEmpty, useApi, useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { ValueFilter } from '@/components/common/data/value-filter'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { ListItem } from '@/components/common/data/list-item'
import { TagFilter } from '@/components/common/record/tags'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { FavoriteFilter } from '@/components/common/data/favorite-filter'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { VirtualList } from '@/components/common/data/virtual-list'
import { ImportButton } from '@/components/common/data/import-dialog'
import { QuickCreate } from '@/components/common/record/quick-create'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { QUESTION_ROW } from '../model/skeleton'
import { LANG_LABEL, QUESTION_CATEGORY_LABEL, QUESTION_GROUP_LABEL } from '../model/labels'
import { QuestionCategoryFilter } from '../components/questions/question-category'
import { bindMenu } from '@/components/common/record-menu'
import { questionMenu } from '../model/menu'
import { questionJson } from '../model/question-json'
import { QUESTION_L } from '../model/limits'
import { isFresh } from '../model/review'
import { QuestionDetail } from '../components/questions/question-detail'

/** Interview question bank: technical and soft questions with my best answers + SRS practice. */
export function QuestionsPage(): ReactElement {
  const navigate = useNavigate()
  const [open, setOpen] = useOpenParam()
  const [category, setCategory] = useState<QuestionCategory | undefined>()
  const [group, setGroup] = useState<QuestionGroup | undefined>()
  const [topic, setTopic] = useState<string | undefined>()
  const [search, setSearch] = useState('')
  const [tagId, setTagId] = useState<string | undefined>()
  const [favorite, setFavorite] = useState(false)
  const term = useDebounced(search.trim())
  const [now] = useState(() => Date.now())
  const base = { search: term || undefined, tagId, favorite: favorite || undefined }
  // Chip counters come from the server (GROUP BY), not from loading the whole bank; a category with no questions is
  // missing there: 0, so its chip hides. An empty bank (the menu's counts) shows its empty state at once.
  const empty = useBaseEmpty('question')
  const blank = { placeholderData: empty ? {} : undefined }
  const { data: rawCounts, isLoading } = useApi('jobs', 'questionCounts', base, blank)
  const counts = Object.fromEntries(
    QUESTION_CATEGORIES.map((c) => [c, rawCounts?.[c] ?? 0])
  ) as Record<QuestionCategory, number>
  const total = QUESTION_CATEGORIES.reduce((n, c) => n + counts[c], 0)
  const list = useInfiniteApi('jobs', 'questions', { ...base, group, category, topic }, { empty })
  const { data: topics = [] } = useApi('jobs', 'topics')
  const { data: due = [] } = useApi('jobs', 'practiceQueue', { limit: 200 })
  // Created from the typed question only (saveModel 'auto'): no empty «Нове питання» in the list.
  const create = useApiMutation('jobs', 'createQuestion', { openInEdit: false })

  // The open question is loaded on its own: an edit that drops it out of the search/tag filter must not close it.
  const openRecord = useInPlaceApi('jobs', 'question', open ?? '', { enabled: !!open })
  const current = openRecord.data

  // What is really narrowing the list, for the «Нічого не знайдено» hint.
  const filters = [
    search.trim() && `за запитом «${search.trim()}»`,
    topic && `у темі «${topic}»`,
    category
      ? `у категорії «${QUESTION_CATEGORY_LABEL[category]}»`
      : group && `у групі «${QUESTION_GROUP_LABEL[group]}»`,
    tagId && 'з вибраною міткою',
    favorite && 'серед обраних'
  ].filter((f): f is string => !!f)
  const resetFilters = (): void => {
    setGroup(undefined)
    setCategory(undefined)
    setTopic(undefined)
    setTagId(undefined)
    setFavorite(false)
    setSearch('')
  }

  // An empty bank has one action — add a question; with a search that matched nothing the header stays put.
  const emptyBank = !isLoading && !total && !term && !tagId && !favorite

  return (
    <Page>
      <PageHeader
        title="Підготовка до співбесід"
        subtitle="Записуйте питання з реальних співбесід і свої найкращі відповіді — тренажер нагадає повторити."
        actions={
          <>
            {/* The whole filtered bank, fetched on click — not just the pages loaded so far. */}
            {!emptyBank && (
              <CopyJsonButton
                what="Питання"
                disabled={!total}
                getData={async () =>
                  (await api.jobs.questions({ ...base, group, category, topic })).map(questionJson)
                }
              />
            )}
            <ImportButton kind="question" onImported={(id) => id && setOpen(id)} />
            {/* Never a dead end: with nothing due it starts extra practice right away. */}
            {!emptyBank && (
              <Button
                variant="soft"
                disabled={!total}
                onClick={() =>
                  navigate(
                    due.length ? '/jobs/questions/practice' : '/jobs/questions/practice?extra=1'
                  )
                }
              >
                <Dumbbell /> Тренування
                {due.length > 0 && <Badge variant="soft">{due.length}</Badge>}
              </Button>
            )}
          </>
        }
      >
        <FilterBar
          emptyBase={!search && !filters.length && list.showEmpty && !list.items.length}
          chips={
            // An empty bank has nothing to filter by: no «Усі» chip over the empty state.
            (total > 0 || term || tagId || favorite) && (
              <QuestionCategoryFilter
                group={group}
                category={category}
                onChange={(next) => {
                  setGroup(next.group)
                  setCategory(next.category)
                }}
                counts={counts}
              />
            )
          }
          trailing={
            <>
              <FavoriteFilter type="question" value={favorite} onChange={setFavorite} />
              <TagFilter entityType="question" value={tagId} onChange={setTagId} />
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Питання або відповідь"
              />
            </>
          }
          secondary={
            topics.length > 0 && (
              <ValueFilter
                value={topic}
                onChange={setTopic}
                options={topics.map((t) => ({ value: t, label: t }))}
                allLabel="Усі теми"
                searchPlaceholder="Знайти тему…"
                resetLabel="Скинути тему"
              />
            )
          }
        />
      </PageHeader>
      <PageBody className="flex min-h-0">
        <MasterDetail
          list={
            <div className="flex min-h-0 flex-1 flex-col gap-2">
              {/* Into the group, category and topic being filtered. */}
              <QuickCreate
                label="Нове питання"
                placeholder="Нове питання: текст і Enter"
                maxLength={QUESTION_L.question}
                pending={create.isPending}
                create={(question) =>
                  create.mutateAsync({
                    question,
                    category: category ?? (group === 'nontechnical' ? 'behavioral' : 'technical'),
                    topic: topic ?? ''
                  })
                }
                onCreated={setOpen}
              />
              <VirtualList
                className="-ml-1 -mr-3 px-1"
                items={list.items}
                loading={list.isLoading}
                getKey={(q) => q.id}
                estimateSize={QUESTION_ROW}
                hasMore={list.hasMore}
                loadingMore={list.loadingMore}
                onLoadMore={list.loadMore}
                empty={
                  !list.isLoading &&
                  !isLoading &&
                  (filters.length ? (
                    <NoResults
                      icon={MessageCircleQuestion}
                      hint={`Питань ${filters.join(' і ')} немає.`}
                      onReset={resetFilters}
                    />
                  ) : (
                    <EmptyState
                      illustration="chat"
                      title="Питань поки немає"
                      hint="Напишіть у полі вище питання, яке поставили на співбесіді, натисніть Enter і додайте свою відповідь."
                    />
                  ))
                }
                renderItem={(q) => {
                  // A never-practised question isn't «due»: the badge would sit on almost every row.
                  const isDue = q.dueAt <= now && !isFresh(q)
                  const active = q.id === open
                  // Only what the filter doesn't already say: topic, category without a filter, a non-default language.
                  const meta = [
                    q.topic,
                    !group && !category ? QUESTION_CATEGORY_LABEL[q.category] : '',
                    q.lang !== 'uk' ? LANG_LABEL[q.lang] : ''
                  ]
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <ListItem
                      active={active}
                      onClick={() => setOpen(active ? null : q.id)}
                      menu={bindMenu(questionMenu, q, { onOpen: () => setOpen(q.id) })}
                    >
                      <div className="flex items-start gap-2">
                        <div className="flex min-w-0 flex-1 items-start gap-1.5">
                          <div className="line-clamp-2 min-w-0 text-body font-medium">
                            {q.question}
                          </div>
                          <FavoriteMark
                            entity={{ type: 'question', id: q.id }}
                            onInk={active}
                            className="mt-0.5"
                          />
                        </div>
                        {(!q.answer.trim() || isDue) && (
                          <div className="flex shrink-0 gap-1">
                            {/* On the ink row the badges take the TagList tint (docs/design-system.md → Метки). */}
                            {!q.answer.trim() && (
                              <Badge
                                variant={active ? 'ink' : 'warn'}
                                className={cn(active && 'bg-ink-foreground/12')}
                              >
                                без відповіді
                              </Badge>
                            )}
                            {isDue && (
                              <Badge
                                variant={active ? 'ink' : 'info'}
                                className={cn(active && 'bg-ink-foreground/12')}
                              >
                                повторити
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                      {meta && (
                        <div
                          className={cn(
                            'mt-1 truncate text-meta',
                            active ? 'text-ink-muted' : 'text-muted-foreground'
                          )}
                        >
                          {meta}
                        </div>
                      )}
                    </ListItem>
                  )
                }}
              />
            </div>
          }
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpen(null)} />
            ) : current && current.id === open ? (
              <QuestionDetail
                key={current.id}
                question={current}
                topics={topics}
                onClose={() => setOpen(null)}
              />
            ) : null
          }
        />
      </PageBody>
    </Page>
  )
}
