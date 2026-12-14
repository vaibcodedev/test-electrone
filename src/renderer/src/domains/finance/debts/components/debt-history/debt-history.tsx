import type { ReactElement } from 'react'
import { ArrowDownLeft, ArrowUpRight, Pencil, Percent, Scale } from 'lucide-react'
import { type Debt, type DebtEntryKind, type DebtEntryRow } from '@shared/domain/debts'
import { useApiMutation, useInPlaceApi } from '@/api/query'
import { SectionLabel } from '@/components/common/data/section-label'
import { EditableScope } from '@/components/common/record/editable-scope'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from '@/components/common/data/fold-button'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useEditDialog } from '@/hooks/form/use-edit-dialog'
import { EntryDialog } from '../entry-dialog'
import { entryTitle } from '../../model/labels'
import { HistoryRow } from '../history-row'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

const NO_ROWS: DebtEntryRow[] = []

/** History rows shown before «Показати ще». */
const HISTORY_FIRST = 10

const ACTIONS: { kind: DebtEntryKind; icon: typeof Pencil }[] = [
  { kind: 'repay', icon: ArrowDownLeft },
  { kind: 'borrow', icon: ArrowUpRight },
  { kind: 'interest', icon: Percent },
  { kind: 'reconcile', icon: Scale }
]

/** The history with its actions: they work in view mode too (EditableScope) — they are entries, not record fields. */
export function History({ debt }: { debt: Debt }): ReactElement {
  const query = useInPlaceApi('debts', 'history', debt.id)
  const stub = useDelayedSkeleton(!query.data)
  const rows = query.data ?? NO_ROWS
  const fold = useFold(rows, HISTORY_FIRST)
  const dialog = useEditDialog<{ kind: DebtEntryKind; entry: DebtEntryRow | null }>()
  const remove = useApiMutation('debts', 'removeEntry', { successMessage: 'Запис видалено' })
  return (
    <section className="flex flex-col gap-3">
      <EditableScope>
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map(({ kind, icon: Icon }) => (
            <Button
              key={kind}
              variant="soft"
              size="sm"
              onClick={() => dialog.openWith({ kind, entry: null })}
            >
              <Icon /> {entryTitle(kind, debt.direction)}
            </Button>
          ))}
        </div>
      </EditableScope>
      <SectionLabel>Історія</SectionLabel>
      {query.failed ? (
        <div className="flex items-center gap-2 text-body text-muted-foreground">
          Не вдалося завантажити історію.
          <Button variant="soft" size="xs" onClick={query.retry}>
            Повторити
          </Button>
        </div>
      ) : stub ? (
        <Skeleton className="h-16 rounded-2xl" />
      ) : rows.length === 0 ? (
        <p className="text-body leading-relaxed text-muted-foreground">
          Записів поки немає. Внесіть платіж або звірте залишок із банком — залишок перерахується
          сам.
        </p>
      ) : (
        <EditableScope>
          <ul className="-mx-3 flex flex-col">
            {fold.shown.map((e) => (
              <HistoryRow
                key={e.id}
                row={e}
                debt={debt}
                onEdit={() => dialog.openWith({ kind: e.kind, entry: e })}
                onRemove={() => remove.mutate(e.id)}
              />
            ))}
          </ul>
          <FoldButton fold={fold} />
        </EditableScope>
      )}
      {dialog.editing && (
        <EntryDialog
          key={dialog.key}
          open={dialog.open}
          onOpenChange={dialog.setOpen}
          debt={debt}
          history={rows}
          entry={dialog.editing.entry}
          kind={dialog.editing.kind}
        />
      )}
    </section>
  )
}
