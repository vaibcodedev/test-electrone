import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Funnel, FunnelTable } from './funnel'
import { WithRate } from './with-rate'

const STEPS = [
  { label: 'Надіслано', value: 48 },
  { label: 'Відповіли', value: 16 },
  { label: 'Співбесіда', value: 6 },
  { label: 'Контракт', value: 0 }
]

interface Row {
  key: string
  label: string
  sent: number
  replied: number
}

const ROWS: Row[] = [
  { key: 'djinni', label: 'Djinni', sent: 30, replied: 12 },
  { key: 'dou', label: 'DOU', sent: 18, replied: 4 },
  { key: 'long', label: 'Дуже довга назва майданчика, що обрізається', sent: 5, replied: 0 }
]

const COLUMNS = [
  { header: 'Надіслано', cell: (r: Row): ReactElement => <>{r.sent}</> },
  {
    header: 'Відповіли',
    cell: (r: Row): ReactElement => <WithRate value={r.replied} rate={(r.replied / r.sent) * 100} />
  }
]

const meta = {
  title: 'Common/Data/Funnel',
  component: Funnel,
  args: { steps: STEPS }
} satisfies Meta<typeof Funnel>

export default meta
type Story = StoryObj<typeof meta>

/** Bars against the first step; counts show the share of it. */
export const Default: Story = {}

export const Empty: Story = {
  args: { steps: STEPS.map((s) => ({ ...s, value: 0 })) }
}

export const Table: Story = {
  render: (): ReactElement => (
    <FunnelTable
      title="За майданчиками"
      description="Де відповідають частіше"
      groupHeader="Майданчик"
      rows={ROWS}
      columns={COLUMNS}
      onRowClick={() => undefined}
    />
  )
}

export const TableEmpty: Story = {
  render: (): ReactElement => (
    <FunnelTable title="За шаблонами" description="Що працює краще" rows={[]} columns={COLUMNS} />
  )
}
