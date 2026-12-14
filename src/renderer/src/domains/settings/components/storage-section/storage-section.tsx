import type { ReactElement } from 'react'
import { RefreshCw } from 'lucide-react'
import { fmtBytes } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Confirm } from '@/components/common/feedback/confirm'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { IconAction } from '@/components/common/actions/icon-action'
import { CardEmptyText } from '@/components/common/feedback/card-empty-text'
import { SectionLabel } from '@/components/common/data/section-label'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { useStorageUsage } from '../../hooks/use-storage-usage'
import { files, partsOf } from '../../model/storage'
import { UsageBar } from '../usage-bar'
import { StoragePartRow } from '../storage-part-row'
import { useDelayedData } from '@/hooks/ui/use-skeleton'

/**
 * «Сховище»: the total with its parts (a bar and a legend with sizes), then «Звільнити місце» — the cleanups
 * that never touch records, files or settings. Logic lives in useStorageUsage; this is markup only. No lime
 * here: settings have no main action.
 */
export function StorageSection(): ReactElement {
  const { usage, recount, openFolder, clearCache, clearLogs, pruneBackups } = useStorageUsage()
  const u = useDelayedData(usage.data)
  const counting = usage.isFetching || recount.isPending
  const prunable = u?.backups.prunable

  return (
    <SettingsSection
      id="storage"
      title="Сховище"
      hint="Скільки місця займає Vault і що можна звільнити. Очищення не зачіпає записи, файли й налаштування."
      action={
        <IconAction
          label="Перерахувати"
          // Not `disabled` while counting: focus would drop to the page.
          aria-disabled={counting}
          onClick={() => !counting && recount.mutate(undefined)}
        >
          <RefreshCw className={cn(counting && 'motion-safe:animate-spin')} />
        </IconAction>
      }
    >
      {usage.isError && !u ? (
        <div className="flex flex-wrap items-center gap-3">
          <CardEmptyText>Не вдалося порахувати розмір.</CardEmptyText>
          <Button variant="soft" size="sm" onClick={() => void usage.refetch()}>
            Повторити
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4" aria-busy={!u || counting}>
          <div className="@container flex flex-col gap-4 rounded-2xl bg-card p-4">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
              <div className="flex flex-col">
                <span className="text-caption text-muted-foreground">Vault займає</span>
                {u ? (
                  <span className="font-display text-stat font-semibold text-foreground">
                    {fmtBytes(u.total)}
                  </span>
                ) : (
                  <Skeleton className="my-1.5 h-7 w-28 rounded-full" />
                )}
              </div>
              {u && u.diskFree !== null && (
                <span className="text-caption text-muted-foreground">
                  На диску вільно {fmtBytes(u.diskFree)}
                </span>
              )}
            </div>
            {u ? (
              <UsageBar parts={partsOf(u)} total={u.total} />
            ) : (
              <Skeleton className="h-2 w-full rounded-full" />
            )}
            <ul className="grid gap-x-8 gap-y-1 @lg:grid-cols-2">
              {u
                ? partsOf(u).map((p) => (
                    <StoragePartRow
                      key={p.key}
                      part={p}
                      onOpen={(folder) => openFolder.mutate({ folder })}
                    />
                  ))
                : Array.from({ length: 6 }, (_, i) => (
                    <li key={i} className="flex min-h-11 items-center">
                      <Skeleton className="h-4 w-full rounded-full" />
                    </li>
                  ))}
            </ul>
          </div>

          <div className="flex flex-col gap-2">
            <SectionLabel>Звільнити місце</SectionLabel>
            <SettingsRow
              label="Кеш"
              hint={`${u ? `${fmtBytes(u.cache.bytes)} · ` : ''}відновиться сам; наступний запуск може бути трохи повільнішим`}
            >
              <Button
                variant="soft"
                size="sm"
                disabled={!u || clearCache.isPending}
                onClick={clearCache.run}
              >
                Очистити кеш
              </Button>
            </SettingsRow>

            <SettingsRow
              label="Старі журнали"
              hint={
                u?.logs.removableBytes
                  ? `${fmtBytes(u.logs.removableBytes)} · поточний журнал залишиться`
                  : 'Старих немає; поточний журнал не видаляється — за ним шукають причину збою'
              }
            >
              <DisabledHint
                reason={u && !u.logs.removableBytes ? 'Старих журналів немає' : undefined}
              >
                <Confirm
                  title="Видалити старі журнали?"
                  description={
                    u
                      ? `Звільниться ${fmtBytes(u.logs.removableBytes)}. Поточний журнал залишиться. Відновити видалене не можна.`
                      : undefined
                  }
                  confirmLabel="Видалити"
                  onConfirm={() => clearLogs.mutate(undefined)}
                >
                  <Button
                    variant="soft"
                    size="sm"
                    aria-label="Видалити старі журнали"
                    disabled={!u?.logs.removableBytes || clearLogs.isPending}
                  >
                    Видалити
                  </Button>
                </Confirm>
              </DisabledHint>
            </SettingsRow>

            <SettingsRow
              label="Старі бекапи"
              hint={
                prunable?.count
                  ? `${files(prunable.count)}, ${fmtBytes(prunable.bytes)} · найновіші залишаться`
                  : 'Зайвих немає: лишаються найновіші, скільки задано в «Бекап»'
              }
            >
              {/* DisabledHint outside Confirm: the other way round a click on the inactive button opened the dialog. */}
              <DisabledHint
                reason={prunable && !prunable.count ? 'Зайвих бекапів немає' : undefined}
              >
                <Confirm
                  title="Видалити старі бекапи?"
                  description={
                    prunable
                      ? `Буде видалено ${files(prunable.count)} (${fmtBytes(prunable.bytes)}). Найновіші бекапи — скільки задано в «Бекап» — і остання страхова копія перед відновленням залишаться, копії перед оновленням теж. Відновити видалене не можна.`
                      : undefined
                  }
                  confirmLabel="Видалити"
                  onConfirm={() => pruneBackups.mutate(undefined)}
                >
                  <Button
                    variant="soft"
                    size="sm"
                    aria-label="Видалити старі бекапи"
                    disabled={!prunable?.count || pruneBackups.isPending}
                  >
                    Видалити
                  </Button>
                </Confirm>
              </DisabledHint>
            </SettingsRow>
          </div>
        </div>
      )}
    </SettingsSection>
  )
}
