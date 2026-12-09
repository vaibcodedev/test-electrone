import { useMemo, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { WINDOW_FROM, useWindowedRows } from './use-windowed-rows'
import { WindowSpacer } from './'

const COLUMNS = ['', '', 'text-right'] as const

const byNumber = (n: number): number => n

/** A table of `count` rows in a scroll box: the rows near the screen are rendered, two spacers stand for the rest. */
function WindowedTable({ count }: { count: number }): ReactElement {
  const items = useMemo(() => Array.from({ length: count }, (_, i) => i + 1), [count])
  const { bodyRef, rows, before, after } = useWindowedRows(items, byNumber, 41)
  return (
    <div data-windowed-scroller className="h-72 w-xl overflow-y-auto rounded-2xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>№</TableHead>
            <TableHead>Дохід</TableHead>
            <TableHead className="text-right">Сума</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody ref={bodyRef}>
          <WindowSpacer height={before} columns={COLUMNS} />
          {rows.map(({ item, key, measure }) => (
            <TableRow key={key} {...measure}>
              <TableCell>{item}</TableCell>
              <TableCell>Регулярний дохід</TableCell>
              <TableCell className="text-right tabular-nums">{item * 100} ₴</TableCell>
            </TableRow>
          ))}
          <WindowSpacer height={after} columns={COLUMNS} />
        </TableBody>
      </Table>
    </div>
  )
}

const meta = { title: 'Common/Data/WindowSpacer', component: WindowSpacer } satisfies Meta<
  typeof WindowSpacer
>

export default meta
type Story = StoryObj<typeof meta>

/** 300 rows: only the ones near the screen are in the DOM, the scrollbar is as long as the whole table. */
export const Long: Story = {
  args: { height: 0, columns: COLUMNS },
  render: (): ReactElement => <WindowedTable count={300} />
}

/** Up to {WINDOW_FROM} rows the table is drawn whole, no spacers. */
export const Short: Story = {
  args: { height: 0, columns: COLUMNS },
  render: (): ReactElement => <WindowedTable count={WINDOW_FROM} />
}
