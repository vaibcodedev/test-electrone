import { useMemo, useCallback, useRef, useState, type ReactElement } from 'react'
import { Building2, Plus, Star } from 'lucide-react'
import { api } from '@/api/client'
import { useApi, useApiMutation, useInfiniteApi, useInPlaceApi, type ItemOf } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { countLabel, plural } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { useDebounced } from '@/hooks/ui/use-debounced'
import { VirtualList } from '@/components/common/data/virtual-list'
import { Button } from '@/components/ui/button'
import { QuickAdd } from '@/components/common/record/quick-add'
import { Page, PageHeader } from '@/components/layouts/page'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { FilterBar } from '@/components/common/data/filter-bar'
import { NoResults } from '@/components/common/feedback/no-results'
import { SearchInput } from '@/components/common/data/search-input'
import { ListItem } from '@/components/common/data/list-item'
import { MasterDetail } from '@/components/layouts/master-detail'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { bindMenu } from '@/components/common/record-menu'
import { CopyJsonButton } from '@/components/common/actions/copy-json-button'
import { ImportButton } from '@/components/common/data/import-dialog'
import { COMPANY_ROW } from '../model/skeleton'
import { companyJson } from '../model/company-json'
import { companyMenu } from '../model/menu'
import { COMPANY_L } from '../model/limits'
import { CompanyEditor } from '../components/companies/company-editor'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'

/** Companies: research notes, contacts and the history of applications/interviews per company. */
export function CompaniesPage(): ReactElement {
  const [search, setSearch] = useState('')
  const [name, setName] = useState('')
  const [openId, setOpenId] = useOpenParam()
  const nameInputRef = useRef<HTMLInputElement>(null)
  const focusNew = (): void => nameInputRef.current?.focus()
  const debounced = useDebounced(search.trim())
  // Paged on the server (100 per page) + virtualized; search runs on the server too.
  // Nothing in the section yet (the menu's counts): the empty state at once, no skeleton.
  const baseEmpty = useRouteBaseEmpty()
  const list = useInfiniteApi(
    'jobs',
    'companies',
    { search: debounced || undefined },
    { empty: baseEmpty }
  )
  const openRecord = useInPlaceApi('jobs', 'company', openId ?? '', { enabled: !!openId })
  const current = openRecord.data
  // Same name already exists → offer to open it instead of creating a duplicate (server dedupes too).
  const typed = useDebounced(name.trim(), 200)
  const { data: existing } = useApi('jobs', 'findCompany', typed, { enabled: typed.length > 0 })
  const { mutate: createCompany, isPending: creating } = useApiMutation('jobs', 'createCompany', {
    openInEdit: false,
    onSuccess: (c) => {
      setName('')
      setOpenId(c.id)
    }
  })
  const submit = useCallback((): void => {
    if (!name.trim() || creating) return
    if (existing) {
      setName('')
      setOpenId(existing.id)
      return
    }
    createCompany({ name: name.trim() })
  }, [name, creating, existing, setOpenId, createCompany])

  // In the toolbar, first: a taken name says so under the field.
  const addField = useMemo(
    () => (
      <div className="flex flex-col gap-1">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          {/* The lime «Компанія» in the header puts the caret here (so the submit is quiet). A taken name opens what exists. */}
          <QuickAdd
            ref={nameInputRef}
            label="Нова компанія"
            aria-label="Назва нової компанії"
            value={name}
            onValueChange={setName}
            placeholder="Нова компанія: назва й Enter"
            maxLength={COMPANY_L.name}
            pending={creating}
            quiet
            submitText={existing ? 'Відкрити' : undefined}
            submitName={existing ? `Відкрити: ${existing.name}` : undefined}
          />
        </form>
        {existing && name.trim() && (
          <p className="max-w-xl px-4 text-caption text-muted-foreground">
            Вже є: <span className="font-medium text-foreground">{existing.name}</span>. Enter
            відкриє її.
          </p>
        )}
      </div>
    ),
    [name, existing, creating, submit]
  )

  // Kept between renders: opening another company draws again only the two rows whose `active` changed.
  const renderItem = useCallback(
    (c: ItemOf<'jobs', 'companies'>, active: boolean): ReactElement => {
      // Meta only when there is something real to say — no «Без опису» filler.
      const meta = [c.stack, c.location].filter(Boolean).join(' · ')
      const apps =
        c.activeCount > 0
          ? `${c.activeCount} ${plural(c.activeCount, ['активна вакансія', 'активні вакансії', 'активних вакансій'])}`
          : c.applicationCount > 0
            ? `${c.applicationCount} ${plural(c.applicationCount, ['вакансія', 'вакансії', 'вакансій'])}`
            : ''
      // Tokens, not opacity: a faded meta fell below 4.5:1 in the light theme.
      const metaTone = active ? 'text-ink-muted' : 'text-muted-foreground'
      return (
        <ListItem
          active={active}
          onClick={() => setOpenId(c.id)}
          menu={bindMenu(companyMenu, c, { onOpen: () => setOpenId(c.id) })}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-body font-medium">{c.name}</span>
              <FavoriteMark entity={{ type: 'company', id: c.id }} onInk={active} />
            </span>
            {c.rating > 0 && (
              <span className={cn('flex shrink-0 items-center gap-0.5 text-caption', metaTone)}>
                <Star className="size-4" />
                {c.rating}
              </span>
            )}
          </div>
          {(meta || apps) && (
            <div className={cn('mt-0.5 flex min-w-0 gap-2 text-caption', metaTone)}>
              <span className="min-w-0 truncate">{meta}</span>
              {apps && <span className="ml-auto shrink-0 tabular-nums">{apps}</span>}
            </div>
          )}
        </ListItem>
      )
    },
    [setOpenId]
  )

  const listPane = (
    <VirtualList
      className="pb-4"
      activeKey={openId}
      items={list.items}
      loading={list.isLoading}
      getKey={(c) => c.id}
      estimateSize={COMPANY_ROW}
      hasMore={list.hasMore}
      loadingMore={list.loadingMore}
      onLoadMore={list.loadMore}
      empty={
        !list.isLoading &&
        (search.trim() ? (
          <NoResults
            icon={Building2}
            hint={`За запитом «${search.trim()}» компаній немає.`}
            onReset={() => setSearch('')}
            className="py-8"
          />
        ) : (
          <EmptyState
            illustration="map-pin"
            title="Компаній поки немає"
            hint="Картка компанії збирає вакансії, контакти й усі співбесіди в одному місці."
            cta={{ label: 'Додати компанію', icon: Plus, onClick: focusNew }}
            className="py-8"
          />
        ))
      }
      renderItem={renderItem}
    />
  )

  // The header keeps its elements between renders: switching the open record (?open=) does not draw it again.
  const actions = useMemo(
    () => (
      <>
        <CopyJsonButton
          what="Компанії"
          disabled={!list.items.length}
          // The whole found list, fetched on click — not just the pages loaded so far.
          getData={async () =>
            (await api.jobs.companies({ search: debounced || undefined })).map(companyJson)
          }
        />
        <ImportButton kind="company" onImported={(id) => id && setOpenId(id)} />
        {/* Lime = the N key: «N» puts the cursor into «Нова компанія…». */}
        <Button variant="lime" onClick={focusNew}>
          <Plus /> Компанія
        </Button>
      </>
    ),
    [debounced, list.items.length, setOpenId]
  )
  const toolbar = useMemo(
    () => (
      <FilterBar
        add={addField}
        emptyBase={!search && !debounced && list.showEmpty && !list.items.length}
        trailing={
          <SearchInput value={search} onChange={setSearch} placeholder="Назва, стек, нотатки" />
        }
      />
    ),
    [addField, debounced, list.items.length, list.showEmpty, search]
  )
  return (
    <Page>
      <PageHeader
        title="Компанії"
        subtitle={
          list.items.length
            ? `${countLabel(list.items.length, list.hasMore, ['компанія', 'компанії', 'компаній'])}. Стек, контакти HR, думки працівників та історія ваших відгуків.`
            : 'Стек, контакти HR, думки працівників та історія ваших відгуків у кожну компанію.'
        }
        actions={actions}
      >
        {toolbar}
      </PageHeader>
      <div className="flex min-h-0 flex-1 px-8 pb-6">
        <MasterDetail
          list={listPane}
          detail={
            openRecord.failed ? (
              <RecordLoadError pane onRetry={openRecord.retry} onClose={() => setOpenId(null)} />
            ) : current && current.id === openId ? (
              <CompanyEditor key={current.id} company={current} onClose={() => setOpenId(null)} />
            ) : null
          }
        />
      </div>
    </Page>
  )
}
