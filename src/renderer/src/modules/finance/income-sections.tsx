import type { ReactElement } from 'react'
import { Link } from 'react-router'
import { ArrowRight, HandCoins, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  incomeInputSchema,
  type Income,
  type RegularIncome,
  type RegularIncomeMonthRow
} from '@shared/domain/finance'
import { rangesOf } from '@/lib/limits'
import { KEEP_PERIOD, useApi, useApiMutation, useInPlaceApi } from '@/lib/query'
import { LoadError } from '@/features/route-error'
import { fmtDayFull, fmtMoney, fmtPercent } from '@/lib/format'
import { cn } from '@/lib/utils'
import { MoneyLines } from '@/components/common/money-value'
import { Confirm } from '@/components/common/confirm'
import { IconAction } from '@/components/common/icon-action'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { CardState } from './parts'
import { MarkAmountAction } from './mark-amount-action'
import { INCOME_KIND_LABEL, sumByCurrency } from './money'
import { monthName, monthRange, noneInMonth } from './month'
import { financeRowMenu } from './menu'
import type { IncomeMode } from './income-dialog'

const AMOUNT_RANGE = rangesOf(incomeInputSchema).amount

const REMOVE_REGULAR_TEXT =
  'Регулярний дохід буде видалено без можливості відновлення. Уже отримані суми залишаться в історії.'
const removeIncomeText = (title: string): string =>
  `«${title}» буде видалено без можливості відновлення.`

/** What the page's single income dialog opens with. */
export type IncomeEdit =
  | { mode: IncomeMode }
  | { mode: 'once'; income: Income }
  | { mode: 'regular'; regular: RegularIncome }

const CARD_TITLE = 'font-display text-heading text-foreground'

function RegularRow({
  row: r,
  month,
  onEdit
}: {
  row: RegularIncomeMonthRow
  month: string
  onEdit: () => void
}): ReactElement {
  const setReceived = useApiMutation('finance', 'setRegularIncomeReceived')
  const setAmount = useApiMutation('finance', 'setRegularIncomeReceived', {
    successMessage: 'Дохід позначено отриманим'
  })
  const remove = useApiMutation('finance', 'removeRegularIncome', {
    successMessage: 'Регулярний дохід видалено'
  })
  const received = !!r.incomeId
  const toggle = (on: boolean): void => setReceived.mutate({ id: r.id, month, received: on })
  // The received record may have been edited: its own currency, and its date when moved out of this month.
  const gotCurrency = r.receivedCurrency ?? r.currency
  const differs =
    r.receivedAmount !== null && (r.receivedAmount !== r.amount || gotCurrency !== r.currency)
  const [from, to] = monthRange(month)
  const movedTo =
    r.receivedAt !== null && (r.receivedAt < from || r.receivedAt > to) ? r.receivedAt : null
  return (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={r}
      ctx={{
        onEdit,
        onRemove: () => remove.mutate(r.id),
        removeConfirm: {
          title: `Видалити регулярний дохід «${r.title}»?`,
          description: REMOVE_REGULAR_TEXT,
          confirmLabel: 'Видалити'
        },
        paid: { on: received, toggle: () => toggle(!received), label: 'Отримано' }
      }}
    >
      <TableRow data-state={received ? 'selected' : undefined}>
        <TableCell>
          <Checkbox
            checked={received}
            aria-label={
              received
                ? `Зняти позначку «Отримано» з «${r.title}»`
                : `Позначити «${r.title}» отриманим`
            }
            onCheckedChange={(v) => toggle(v === true)}
          />
        </TableCell>
        <TableCell className="w-full max-w-0 font-medium">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate" title={r.title}>
              {r.title}
            </span>
            {!r.active && <Badge variant="outline">вимкнений</Badge>}
          </div>
        </TableCell>
        <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
          {fmtDayFull(r.dueAt)}
        </TableCell>
        <TableCell className="hidden text-muted-foreground @2xl:table-cell">
          {INCOME_KIND_LABEL[r.kind]}
        </TableCell>
        <TableCell className="text-right whitespace-nowrap tabular-nums">
          {fmtMoney(r.amount, r.currency)}
          {(differs || movedTo !== null) && r.receivedAmount !== null && (
            <div className="text-caption text-muted-foreground">
              отримано {fmtMoney(r.receivedAmount, gotCurrency)}
              {movedTo !== null && ` · ${fmtDayFull(movedTo)}`}
            </div>
          )}
        </TableCell>
        <TableCell>
          <div className="flex justify-end">
            <MarkAmountAction
              label="Отримано іншою сумою"
              icon={<HandCoins />}
              fieldLabel={`Скільки надійшло за ${monthName(month)}`}
              submitLabel="Позначити отриманим"
              currency={gotCurrency}
              initial={r.receivedAmount ?? r.amount}
              range={AMOUNT_RANGE}
              onSubmit={(amount) =>
                setAmount.mutateAsync({ id: r.id, month, received: true, amount })
              }
            />
            <IconAction label="Змінити" onClick={onEdit}>
              <Pencil />
            </IconAction>
            <Confirm
              title={`Видалити регулярний дохід «${r.title}»?`}
              description={REMOVE_REGULAR_TEXT}
              onConfirm={() => remove.mutate(r.id)}
            >
              <IconAction
                label="Видалити регулярний дохід"
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 />
              </IconAction>
            </Confirm>
          </div>
        </TableCell>
      </TableRow>
    </RecordMenu>
  )
}

/** Monthly incomes of the month: expected, and «Отримано» turns each into an income of the month. */
export function RegularIncomeSection({
  month,
  onEdit
}: {
  month: string
  onEdit: (edit: IncomeEdit) => void
}): ReactElement {
  const query = useInPlaceApi('finance', 'regularIncomeMonth', { month }, KEEP_PERIOD)
  const { data: rows } = query
  const { data: all = [] } = useApi('finance', 'regularIncomes')
  const add = (): void => onEdit({ mode: 'regular' })
  const expected = sumByCurrency(rows, (r) => [r.currency, r.amount])
  const received = sumByCurrency(
    rows?.filter((r) => r.incomeId),
    (r) => [r.receivedCurrency ?? r.currency, r.receivedAmount ?? r.amount]
  )
  // Switched off and not received this month: reachable for editing below the table.
  const inactive = all.filter((s) => !s.active && !rows?.some((r) => r.id === s.id))

  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Регулярні доходи на {monthName(month)}</CardTitle>
        {rows && rows.length > 0 && (
          <>
            <CardDescription>
              Позначте «Отримано», коли гроші надійшли: тоді дохід увійде в підсумки місяця.
            </CardDescription>
            <CardAction>
              <Button variant="subtle" size="xs" onClick={add}>
                <Plus /> Додати регулярний
              </Button>
            </CardAction>
          </>
        )}
      </CardHeader>
      <CardContent className="px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити регулярні доходи" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            text={
              all.some((s) => s.active)
                ? `За ${monthName(month)} регулярних надходжень не очікується`
                : 'Зарплата, аванс, стипендія: додайте один раз — щомісяця вони чекатимуть позначки «Отримано».'
            }
            action={
              <Button variant="subtle" size="xs" onClick={add}>
                <Plus /> Додати регулярний
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-0 whitespace-nowrap">Отримано</TableHead>
                <TableHead>Дохід</TableHead>
                <TableHead>Надходить</TableHead>
                <TableHead className="hidden @2xl:table-cell">Вид</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <RegularRow
                  key={r.id}
                  row={r}
                  month={month}
                  onEdit={() => onEdit({ mode: 'regular', regular: r })}
                />
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Очікується за місяць</TableCell>
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right">
                  <MoneyLines value={expected} className="items-end" />
                </TableCell>
                <TableCell />
              </TableRow>
              <TableRow>
                <TableCell colSpan={3}>Отримано</TableCell>
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right">
                  <MoneyLines
                    value={received}
                    className="items-end text-muted-foreground"
                    emptyLabel="ще нічого"
                  />
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        )}
        {inactive.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 px-3 text-caption text-muted-foreground">
            Вимкнені:
            {inactive.map((s) => (
              <Button
                key={s.id}
                variant="soft"
                size="xs"
                className="max-w-[24ch]"
                title={s.title}
                onClick={() => onEdit({ mode: 'regular', regular: s })}
              >
                <span className="truncate">{s.title}</span>
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/** Incomes of the month besides contracts: one-off and the regular ones already received. */
export function OtherIncomeSection({
  month,
  onEdit
}: {
  month: string
  onEdit: (edit: IncomeEdit) => void
}): ReactElement {
  const [from, to] = monthRange(month)
  const query = useInPlaceApi('finance', 'incomes', { from, to }, KEEP_PERIOD)
  const { data: rows } = query
  const remove = useApiMutation('finance', 'removeIncome', { successMessage: 'Дохід видалено' })
  const total = sumByCurrency(rows, (r) => [r.currency, r.amount])
  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Інші доходи за {monthName(month)}</CardTitle>
        {rows && rows.length > 0 && (
          <CardDescription>
            Разові надходження й отримані регулярні — усе, крім оплат за контрактами.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити доходи" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            text={noneInMonth(month, 'інших доходів')}
            action={
              <Button variant="subtle" size="xs" onClick={() => onEdit({ mode: 'once' })}>
                <Plus /> Додати дохід
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Дохід</TableHead>
                <TableHead className="hidden @2xl:table-cell">Вид</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <RecordMenu
                  asChild
                  key={r.id}
                  def={financeRowMenu}
                  record={r}
                  ctx={{
                    onEdit: () => onEdit({ mode: 'once', income: r }),
                    onRemove: () => remove.mutate(r.id),
                    removeConfirm: {
                      title: 'Видалити дохід?',
                      description: removeIncomeText(r.title),
                      confirmLabel: 'Видалити'
                    }
                  }}
                >
                  <TableRow>
                    <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                      {fmtDayFull(r.at)}
                    </TableCell>
                    <TableCell className="w-full max-w-0 font-medium">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate" title={r.title}>
                          {r.title}
                        </span>
                        {r.regularId && <Badge variant="soft">регулярний</Badge>}
                      </div>
                      {r.note && (
                        <div
                          className="truncate text-caption font-normal text-muted-foreground"
                          title={r.note}
                        >
                          {r.note}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground @2xl:table-cell">
                      {INCOME_KIND_LABEL[r.kind]}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      {fmtMoney(r.amount, r.currency)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <IconAction
                          label="Змінити"
                          onClick={() => onEdit({ mode: 'once', income: r })}
                        >
                          <Pencil />
                        </IconAction>
                        <Confirm
                          title="Видалити дохід?"
                          description={removeIncomeText(r.title)}
                          onConfirm={() => remove.mutate(r.id)}
                        >
                          <IconAction
                            label="Видалити дохід"
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 />
                          </IconAction>
                        </Confirm>
                      </div>
                    </TableCell>
                  </TableRow>
                </RecordMenu>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Разом</TableCell>
                <TableCell className="hidden @2xl:table-cell" />
                <TableCell className="text-right font-semibold">
                  <MoneyLines value={total} className="items-end" />
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

/**
 * Secondary columns, hidden in a narrow card so «На руки» never scrolls away; client and platform move
 * under the contract at the same threshold (no duplicate). Body, header and footer use the same classes.
 */
const CLIENT_COL = 'hidden @5xl:table-cell'
const PLATFORM_COL = 'hidden @5xl:table-cell'
const FEE_COL = 'hidden @2xl:table-cell'

/** Under the contract while the client and platform columns are hidden: «Acme · Upwork». */
const sourceOf = (r: { clientName: string | null; platformName: string | null }): string =>
  [r.clientName, r.platformName ?? 'напряму'].filter(Boolean).join(' · ')

/** Paid contract payments of the month minus the platform fee: they are entered in the contract, not here. */
export function ContractIncomeSection({ month }: { month: string }): ReactElement {
  const [from, to] = monthRange(month)
  const query = useInPlaceApi('finance', 'income', { from, to }, KEEP_PERIOD)
  const { data: rows } = query
  const totals = {
    gross: sumByCurrency(rows, (r) => [r.currency, r.gross]),
    fee: sumByCurrency(rows, (r) => [r.currency, r.fee]),
    net: sumByCurrency(rows, (r) => [r.currency, r.net])
  }
  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className={CARD_TITLE}>Оплати за контрактами</CardTitle>
        {rows && rows.length > 0 && (
          <CardDescription>
            За вирахуванням комісії платформи. Оплати позначаються в контракті.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="px-2">
        {query.failed ? (
          <LoadError title="Не вдалося завантажити оплати" onRetry={query.retry} />
        ) : !rows ? (
          <Skeleton className="mx-3 h-24 rounded-2xl" />
        ) : rows.length === 0 ? (
          <CardState
            icon={ArrowRight}
            text={`${noneInMonth(month, 'оплат')}: їх позначають у контракті`}
            action={
              <Button asChild variant="subtle" size="xs">
                <Link to="/clients">
                  До контрактів <ArrowRight />
                </Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Дата</TableHead>
                <TableHead>Контракт</TableHead>
                <TableHead className={CLIENT_COL}>Клієнт</TableHead>
                <TableHead className={PLATFORM_COL}>Платформа</TableHead>
                <TableHead className="text-right">Сума</TableHead>
                <TableHead className={cn('text-right', FEE_COL)}>Комісія</TableHead>
                <TableHead className="text-right">На руки</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.paymentId}>
                  <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {fmtDayFull(r.paidAt)}
                  </TableCell>
                  <TableCell className="w-full max-w-0 min-w-24">
                    <Button
                      asChild
                      variant="link"
                      className="h-auto max-w-full justify-start font-medium no-underline hover:underline"
                    >
                      <Link to={`/projects/${r.projectId}`} title={r.projectTitle}>
                        <span className="truncate">{r.projectTitle}</span>
                      </Link>
                    </Button>
                    <span
                      className="block truncate text-caption text-muted-foreground @5xl:hidden"
                      title={sourceOf(r)}
                    >
                      {sourceOf(r)}
                    </span>
                  </TableCell>
                  <TableCell className={cn('max-w-45', CLIENT_COL)}>
                    <span className="block truncate" title={r.clientName ?? undefined}>
                      {r.clientName ?? '—'}
                    </span>
                  </TableCell>
                  <TableCell className={PLATFORM_COL}>
                    {r.platformName ? (
                      <Badge variant="soft">{r.platformName}</Badge>
                    ) : (
                      <Badge variant="outline">Напряму</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    {fmtMoney(r.gross, r.currency)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      'text-right whitespace-nowrap text-muted-foreground tabular-nums',
                      FEE_COL
                    )}
                  >
                    {r.fee ? (
                      <>
                        <div>{fmtMoney(r.fee, r.currency)}</div>
                        <div className="text-caption">{fmtPercent(r.feePercent)}</div>
                      </>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                    {fmtMoney(r.net, r.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                {/* Hidden columns get their own hidden cells: a colSpan over them shifts the sums. */}
                <TableCell colSpan={2}>Разом за місяць</TableCell>
                <TableCell className={CLIENT_COL} />
                <TableCell className={PLATFORM_COL} />
                <TableCell className="text-right">
                  <MoneyLines value={totals.gross} className="items-end" />
                </TableCell>
                <TableCell className={cn('text-right text-muted-foreground', FEE_COL)}>
                  <MoneyLines value={totals.fee} className="items-end" />
                </TableCell>
                <TableCell className="text-right font-semibold">
                  <MoneyLines value={totals.net} className="items-end" />
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
