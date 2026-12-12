import type { Meta, StoryObj } from '@storybook/react-vite'
import { LedgerList } from './ledger-list'

const meta = {
  title: 'Mobile/LedgerList',
  component: LedgerList,
  args: {
    label: 'Історія',
    rows: [
      {
        key: 'e3',
        title: 'Відсотки',
        date: '1 грудня 2026',
        change: '+412,50 ₴',
        after: 'залишок 18 412,50 ₴'
      },
      {
        key: 'e2',
        title: 'Платіж',
        date: '20 листопада 2026',
        detail: 'з них відсотки й комісії 350,00 ₴ · переказ з картки Моно',
        change: '−2 000,00 ₴',
        down: true,
        after: 'залишок 18 000,00 ₴'
      },
      {
        key: 'e1',
        title: 'Позичено',
        date: '3 листопада 2026',
        detail: 'Ноутбук у розстрочку',
        change: '+20 000,00 ₴',
        after: 'залишок 20 000,00 ₴'
      }
    ]
  }
} satisfies Meta<typeof LedgerList>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** Only the newest entries are on the phone. */
export const Cut: Story = {
  args: { note: 'Тут останні 100 записів — уся історія на комп’ютері.' }
}
