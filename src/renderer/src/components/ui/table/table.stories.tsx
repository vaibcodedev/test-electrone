import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from '../badge'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow
} from '../table'

const meta = { title: 'UI/Table', component: Table } satisfies Meta<typeof Table>

export default meta
type Story = StoryObj<typeof meta>

const rows = [
  ['Підписка на хостинг', 'Оплачено', '$12'],
  ['Домен', 'Очікує', '$15']
] as const

export const Default: Story = {
  render: (): ReactElement => (
    <Table className="w-[28rem]">
      <TableCaption>Регулярні платежі</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Назва</TableHead>
          <TableHead>Стан</TableHead>
          <TableHead className="text-right">Сума</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([name, state, sum]) => (
          <TableRow key={name}>
            <TableCell>{name}</TableCell>
            <TableCell>
              <Badge variant={state === 'Оплачено' ? 'success' : 'warn'}>{state}</Badge>
            </TableCell>
            <TableCell className="text-right">{sum}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={2}>Разом</TableCell>
          <TableCell className="text-right">$27</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )
}
