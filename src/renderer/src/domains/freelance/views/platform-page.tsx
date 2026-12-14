import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Archive, ArchiveRestore, SearchX } from 'lucide-react'
import type { Platform } from '@shared/domain/freelance'
import { useApiMutation, useInfiniteApi, useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { Button } from '@/components/ui/button'
import { fmtMoney, fmtPercent } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Badge } from '@/components/ui/badge'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Page, PageHeader } from '@/components/layouts/page'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { PROJECT_STATUS_BADGE } from '@/lib/ui/status-tone'
import { BILLING_LABEL, PROJECT_STATUS_LABEL, type Currency } from '@shared/domain/crm'
import { NewProposalButton } from '../components/proposals/new-proposal-button'
import { ProposalsTab } from '../components/proposals/proposals-tab'
import { useNewParam } from '@/hooks/nav/use-new-param'
import { CreditsTab } from '../components/platform/credits-tab'
import { StatsTab } from '../components/platform/stats-tab'
import { PlatformSettingsTab } from '../components/platform/platform-settings-tab'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

type Tab = 'proposals' | 'contracts' | 'credits' | 'stats' | 'settings'

/** What «Вартість» counts, in the words of the project page (money-header): the work's value, not money received. */
const VALUE_HINT =
  'Фікс — вартість проєкту, погодинна — відстежені години × ставка, ретейнер — сума × місяці. Це ще не гроші: отримане — в «Оплачено».'

/** Per currency, one line each — never converted; nothing yet is «—». */
function MoneyCell({ value }: { value: Partial<Record<Currency, number>> }): React.ReactElement {
  const entries = moneyEntries(value)
  if (!entries.length) return <span className="text-muted-foreground">—</span>
  return (
    <span className="flex flex-col">
      {entries.map(([c, v]) => (
        <span key={c}>{fmtMoney(v, c)}</span>
      ))}
    </span>
  )
}

function ContractsTab({ platform }: { platform: Platform }): React.ReactElement {
  const navigate = useNavigate()
  // Paged table: 100 contracts at a time, «Показати ще» below.
  const page = useInfiniteApi('projects', 'list', { platformId: platform.id })
  const projects = page.items
  const isLoading = page.isLoading
  if (!isLoading && projects.length === 0) {
    return (
      <EmptyState
        illustration="thumb-up"
        title="Контрактів поки немає"
        hint="Відкрийте виграний відгук і натисніть «Контракт» — клієнт і проєкт з’являться тут і в «Клієнтах і проєктах»."
      />
    )
  }
  return (
    // Columns follow the table's own width (the window, the chat): the contract keeps the rest of the row; what has no
    // column yet goes under its name (client, billing, status) or into «На руки» (the fee). «На руки» is always there.
    <div className="@container overflow-hidden rounded-2xl ring-1 ring-border">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Контракт</TableHead>
            <TableHead className="hidden @3xl:table-cell">Клієнт</TableHead>
            <TableHead className="hidden @xl:table-cell">Статус</TableHead>
            <TableHead className="hidden @4xl:table-cell">Оплата</TableHead>
            <TableHead className="hidden text-right @lg:table-cell">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span tabIndex={0} className="cursor-help">
                    Вартість
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-72">{VALUE_HINT}</TooltipContent>
              </Tooltip>
            </TableHead>
            <TableHead className="hidden text-right @md:table-cell">Оплачено</TableHead>
            <TableHead className="text-right @max-2xl:pr-4">На руки</TableHead>
            <TableHead className="hidden pr-4 text-right @2xl:table-cell">Комісія</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {projects.map((p) => (
            <TableRow
              key={p.id}
              tabIndex={0}
              className="cursor-pointer"
              onClick={() => navigate(`/projects/${p.id}`)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/projects/${p.id}`)}
            >
              {/* w-full + max-w-0: the title takes what the other columns leave and truncates there. */}
              <TableCell className="w-full max-w-0 pl-4">
                <span className="block truncate font-medium" title={p.title}>
                  {p.title}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-caption text-muted-foreground @3xl:hidden">
                  <Badge variant={PROJECT_STATUS_BADGE[p.status]} className="@xl:hidden">
                    {PROJECT_STATUS_LABEL[p.status]}
                  </Badge>
                  <span className="truncate">
                    {[p.clientName, BILLING_LABEL[p.billing]].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </TableCell>
              <TableCell className="hidden text-muted-foreground @3xl:table-cell">
                {p.clientName ?? '—'}
              </TableCell>
              <TableCell className="hidden @xl:table-cell">
                <Badge variant={PROJECT_STATUS_BADGE[p.status]}>
                  {PROJECT_STATUS_LABEL[p.status]}
                </Badge>
              </TableCell>
              <TableCell className="hidden text-muted-foreground @4xl:table-cell">
                {BILLING_LABEL[p.billing]}
              </TableCell>
              <TableCell className="hidden text-right tabular-nums @lg:table-cell">
                {p.billing === 'none' || p.earnedAmount === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  fmtMoney(p.earnedAmount, p.currency)
                )}
              </TableCell>
              <TableCell className="hidden text-right tabular-nums @md:table-cell">
                <MoneyCell value={p.paid} />
              </TableCell>
              <TableCell className="text-right tabular-nums @max-2xl:pr-4">
                <MoneyCell value={p.netPaid} />
                <span className="block text-caption text-muted-foreground @2xl:hidden">
                  −{fmtPercent(p.effectiveFeePercent)}
                </span>
              </TableCell>
              <TableCell className="hidden pr-4 text-right text-muted-foreground tabular-nums @2xl:table-cell">
                {fmtPercent(p.effectiveFeePercent)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {page.hasMore && (
        <div className="flex justify-center border-t border-border p-2">
          <Button variant="subtle" size="sm" disabled={page.loadingMore} onClick={page.loadMore}>
            {page.loadingMore ? 'Завантажую…' : 'Показати ще'}
          </Button>
        </div>
      )}
    </div>
  )
}

/** `/freelance/p/:platformId` — one platform with its proposals, contracts, credits, stats and settings. */
export function PlatformPage(): React.ReactElement {
  const { platformId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const record = useInPlaceApi('platforms', 'get', platformId, { enabled: !!platformId })
  const { data: platform, isLoading } = record
  const skeleton = useDelayedSkeleton(isLoading)
  const update = useApiMutation('platforms', 'update', { successMessage: 'Платформа знову в меню' })
  const [, setOpenId] = useOpenParam()
  // «+ Відгук» sits in the page header (where `N` looks for it); the overview lands here with ?new=1.
  const [newOpen, setNewOpen] = useState(false)
  useNewParam(() => setNewOpen(true))

  if (record.failed)
    return <LoadError title="Не вдалося завантажити платформу" onRetry={record.retry} />
  // The route's shape (header, tab row, the board): the same as while the page chunk loaded.
  if (skeleton) return <PageSkeleton kind="board" />
  if (!platform)
    return (
      <EmptyState
        icon={SearchX}
        title="Платформу не знайдено"
        hint="Можливо, вона в архіві або її видалено."
      />
    )

  const tabs: { value: Tab; label: string }[] = [
    { value: 'proposals', label: 'Відгуки' },
    { value: 'contracts', label: 'Контракти' },
    ...(platform.creditsName ? [{ value: 'credits' as Tab, label: platform.creditsName }] : []),
    { value: 'stats', label: 'Статистика' },
    { value: 'settings', label: 'Налаштування' }
  ]
  const requested = params.get('tab') as Tab | null
  const tab: Tab = requested && tabs.some((t) => t.value === requested) ? requested : 'proposals'

  return (
    <Page>
      <Tabs
        value={tab}
        onValueChange={(v) =>
          setParams(
            (prev) => {
              const next = new URLSearchParams(prev)
              next.set('tab', v)
              next.delete('open')
              return next
            },
            { replace: true }
          )
        }
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <PageHeader
          title={
            <span className="flex items-center gap-3">
              <span
                className="size-3 shrink-0 rounded-full"
                style={{ background: platform.color ?? 'var(--muted-foreground)' }}
              />
              {platform.name}
            </span>
          }
          subtitle={
            platform.archived
              ? 'В архіві'
              : `Типова комісія ${fmtPercent(platform.defaultFeePercent)}${platform.creditsName ? ` · ${platform.creditsName} — ${fmtMoney(platform.creditPrice, platform.currency)} за одиницю` : ''}`
          }
          actions={
            tab === 'proposals' && (
              <NewProposalButton
                platform={platform}
                open={newOpen}
                onOpenChange={setNewOpen}
                onCreated={(p) => setOpenId(p.id)}
              />
            )
          }
        >
          <TabsList className="w-fit">
            {tabs.map((t) => (
              <TabsTrigger key={t.value} value={t.value}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </PageHeader>
        {platform.archived && (
          <div className="mx-8 mb-3 flex items-center gap-3 rounded-2xl bg-foreground/5 px-4 py-2.5 text-body">
            <Archive className="size-4 text-muted-foreground" />
            <span className="flex-1">Платформа в архіві — прихована з меню</span>
            <Button
              variant="subtle"
              size="xs"
              onClick={() => update.mutate({ id: platform.id, patch: { archived: false } })}
            >
              <ArchiveRestore /> Повернути
            </Button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-hidden px-8 pb-6">
          <TabsContent value="proposals" className="h-full">
            <ProposalsTab platform={platform} onNew={() => setNewOpen(true)} />
          </TabsContent>
          <TabsContent
            value="contracts"
            className="h-full overflow-y-auto has-[>[data-slot=empty]]:flex has-[>[data-slot=empty]]:flex-col"
          >
            <ContractsTab platform={platform} />
          </TabsContent>
          {platform.creditsName && (
            <TabsContent value="credits" className="h-full overflow-y-auto">
              <CreditsTab platform={platform} />
            </TabsContent>
          )}
          <TabsContent value="stats" className="h-full overflow-y-auto">
            <StatsTab platform={platform} />
          </TabsContent>
          <TabsContent value="settings" className="h-full overflow-y-auto">
            <PlatformSettingsTab platform={platform} />
          </TabsContent>
        </div>
      </Tabs>
    </Page>
  )
}
