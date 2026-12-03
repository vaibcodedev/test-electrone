import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { FROM, INCOME, MONTH, TO } from '../finance.fixtures'
import { OtherIncomeSection } from './other-income-section'

const meta = {
  title: 'Domains/Finance/OtherIncomeSection',
  component: OtherIncomeSection,
  args: { month: MONTH, onEdit: () => undefined }
} satisfies Meta<typeof OtherIncomeSection>

export default meta
type Story = StoryObj<typeof meta>

const seedRows = (rows: unknown[]): ReturnType<typeof seeded> =>
  seeded([[['finance', 'incomes', { from: FROM, to: TO }], rows]])

export const WithIncome: Story = {
  decorators: [
    seedRows([
      INCOME,
      { ...INCOME, id: 'i2', title: 'Продаж монітора', kind: 'sale', amount: 6500 }
    ])
  ]
}
export const Empty: Story = { decorators: [seedRows([])] }
