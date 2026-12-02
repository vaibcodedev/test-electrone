import type { ReactElement } from 'react'
import { ArrowDownLeft, ArrowUpRight, Pencil, Percent, Scale, Trash2 } from 'lucide-react'
import {
  debtInputSchema,
  type Debt,
  type DebtEntryKind,
  type DebtEntryRow,
  type DebtPatch
} from '@shared/domain/debts'
import { useApiMutation, useInPlaceApi } from '@/lib/query'
import { limitsOf } from '@/lib/limits'
import { fmtDay, fmtMoney, fmtMoneyCompact } from '@/lib/format'
import { cn } from '@/lib/utils'
import { DetailPane, EntityAside, SectionLabel } from '@/components/common/master-detail'
import { EditableScope, useReadOnly } from '@/components/common/detail-mode-context'
import { ProgressLine } from '@/components/common/progress-line'
import { IconAction } from '@/components/common/icon-action'
import { Confirm } from '@/components/common/confirm'
import { toastTrashed } from '@/components/common/trash-toast'
import { useFold } from '@/hooks/use-fold'
import { FoldButton } from '@/components/common/fold-button'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { AutoMarkdown, AutoTitle, EditorStack } from '../../claude/editor-kit'
import { financeRowMenu } from '../menu'
import { monthName, currentMonth } from '../month'
import { useEditDialog } from '../use-edit-dialog'
import { DebtTermsFields, DebtTermsView } from './debt-terms'
import { DebtEstimate } from './debt-estimate'
import { EntryDialog } from './entry-dialog'
import { DIRECTION_LABEL, KIND_LABEL, entryLabel, entryTitle } from './labels'
import { StatusBadge } from './parts'

const L = limitsOf(debtInputSchema)
const NO_ROWS: DebtEntryRow[] = []
/** History rows shown before «Показати ще». */
const HISTORY_FIRST = 10

/** Balance, status and this month's payment: the head of the record. */
function BalanceBlock({ debt: d }: { debt: Debt }): ReactElement {
  const money = (n: number): string => fmtMoney(n, d.currency)
  return (
    <div className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-ink-foreground">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-body font-medium text-ink-muted">
          {d.status === 'overpaid'
            ? 'Переплата'
            : d.direction === 'owe'
              ? 'Залишок боргу'
              : 'Вам винні'}
        </span>
        <span className="text-meta text-ink-muted">
          {d.status === 'closed' && d.closedAt
            ? `Закрито ${fmtDay(d.closedAt)}`
            : d.nextDueAt
              ? `Наступний платіж ${fmtDay(d.nextDueAt)}`
              : null}
        </span>
      </div>
      <span className="font-display text-stat leading-none tabular-nums wrap-anywhere">
        {money(Math.abs(d.balance))}
      </span>
      {d.charged > 0 && (
        <span className="text-caption text-ink-muted">
          {`Відсотки й комісії з початку обліку: ${money(d.charged)}`}
        </span>
      )}
      {d.required !== null &&
        d.status === 'open' &&
        (d.paidByStart ? (
          <span className="text-caption text-ink-muted">
            {`За ${monthName(currentMonth())}: платіж сплачено до «Станом на» — він уже в залишку.`}
          </span>
        ) : (
          <ProgressLine
            tone="ink"
            continuous
            value={Math.min(d.paidThisMonth, d.required)}
            total={d.required}
            label={`За ${monthName(currentMonth())}: сплачено ${money(d.paidThisMonth)} з ≈ ${money(d.required)}`}
          />
        ))}
    </div>
  )
}

const ACTIONS: { kind: DebtEntryKind; icon: typeof Pencil }[] = [
  { kind: 'repay', icon: ArrowDownLeft },
  { kind: 'borrow', icon: ArrowUpRight },
  { kind: 'interest', icon: Percent },
  { kind: 'reconcile', icon: Scale }
]

function HistoryRow({
  row: e,
  debt,
  onEdit,
  onRemove
}: {
  row: DebtEntryRow
  debt: Debt
  onEdit: () => void
  onRemove: () => void
}): ReactElement {
  const money = (n: number): string => fmtMoney(n, debt.currency)
  const remove = {
    title: 'Видалити запис історії?',
    description: 'Залишок боргу перерахується. Відновити не можна.',
    confirmLabel: 'Видалити'
  }
  const sign = e.delta > 0 ? '+' : e.delta < 0 ? '−' : ''
  // Big sums shortened (the pane may be 420px wide); the exact ones are in the line below and in «Змінити».
  const compact = (n: number): string => fmtMoneyCompact(n, debt.currency)
  const details = [
    e.kind === 'reconcile' ? `банк показав ${money(e.amount)}` : null,
    e.kind === 'repay' && e.charged > 0 && debt.direction === 'owe'
      ? `з них відсотки й комісії ${money(e.charged)}`
      : null,
    e.kind !== 'reconcile' && Math.abs(e.delta) >= 100_000 ? money(e.amount) : null,
    e.spent && e.spentCurrency ? `купили за ${fmtMoney(e.spent, e.spentCurrency)}` : null,
    e.note || null
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={{ title: entryLabel(e.kind, debt.direction) }}
      ctx={{ onEdit, onRemove, removeConfirm: remove }}
    >
      <li className="flex items-start gap-3 rounded-2xl px-3 py-2 hover:bg-(--tile-hover)">
        <div className="min-w-0 flex-1 wrap-anywhere">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-body font-medium">{entryLabel(e.kind, debt.direction)}</span>
            <span className="text-caption text-muted-foreground tabular-nums">{fmtDay(e.at)}</span>
          </div>
          {details && (
            <div className="line-clamp-2 text-caption text-muted-foreground" title={details}>
              {details}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end text-right">
          <span className={cn('text-body font-medium tabular-nums', e.delta < 0 && 'text-success')}>
            {e.delta === 0 ? '0' : `${sign}${compact(Math.abs(e.delta))}`}
          </span>
          <span className="text-meta text-muted-foreground tabular-nums">{`залишок ${compact(e.balanceAfter)}`}</span>
        </div>
        <div className="flex shrink-0">
          <IconAction label="Змінити" onClick={onEdit}>
            <Pencil />
          </IconAction>
          <Confirm {...remove} onConfirm={onRemove}>
            <IconAction
              label="Видалити запис"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </IconAction>
          </Confirm>
        </div>
      </li>
    </RecordMenu>
  )
}

/** The history with its actions: they work in view mode too (EditableScope) — they are entries, not record fields. */
function History({ debt }: { debt: Debt }): ReactElement {
  const query = useInPlaceApi('debts', 'history', debt.id)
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
      ) : !query.data ? (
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

function Terms({ debt, save }: { debt: Debt; save: (p: DebtPatch) => void }): ReactElement {
  const readOnly = useReadOnly()
  // The same query as the history list (shared cache): the first entry's date bounds «Станом на».
  const { data: history } = useInPlaceApi('debts', 'history', debt.id)
  const firstEntryAt = history?.length ? Math.min(...history.map((h) => h.at)) : null
  return (
    <section className="flex flex-col gap-3">
      <SectionLabel>Умови</SectionLabel>
      {readOnly ? (
        <DebtTermsView debt={debt} />
      ) : (
        <DebtTermsFields
          value={debt}
          firstEntryAt={debt.entryCount > 0 ? (firstEntryAt ?? debt.startAt) : null}
          // An emptied balance is not a value: the field shows its own error and nothing is saved.
          onChange={({ startBalance, ...rest }) =>
            save(startBalance === null ? rest : { ...rest, startBalance })
          }
        />
      )}
    </section>
  )
}

export function DebtDetail({ debt, onClose }: { debt: Debt; onClose: () => void }): ReactElement {
  const entity = { type: 'debt' as const, id: debt.id }
  const update = useApiMutation('debts', 'update')
  const remove = useApiMutation('debts', 'remove', {
    onSuccess: () => toastTrashed('Борг переміщено в кошик', entity)
  })
  const save = (patch: DebtPatch): void => update.mutate({ id: debt.id, patch })
  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(debt.id)}
      emptyHint={false}
      headerExtra={
        <>
          <Badge variant="outline">{DIRECTION_LABEL[debt.direction]}</Badge>
          <Badge variant="outline">{KIND_LABEL[debt.kind]}</Badge>
          <StatusBadge debt={debt} />
        </>
      }
      aside={<EntityAside entity={entity} createdAt={debt.createdAt} updatedAt={debt.updatedAt} />}
    >
      <EditorStack className="@container">
        <AutoTitle
          value={debt.title}
          onSave={(title) => save({ title })}
          maxLength={L.title}
          placeholder="Кому винен"
        />
        <BalanceBlock debt={debt} />
        <History debt={debt} />
        {debt.status === 'open' && <DebtEstimate key={debt.balance} debt={debt} />}
        <Terms debt={debt} save={save} />
        <AutoMarkdown
          label="Нотатка"
          value={debt.note}
          onSave={(note) => save({ note })}
          placeholder="Номер договору, умови, домовленості"
          maxLength={L.note}
          minHeight="80px"
        />
      </EditorStack>
    </DetailPane>
  )
}
