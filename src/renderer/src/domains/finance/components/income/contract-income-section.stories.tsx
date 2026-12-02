import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { CONTRACT_ROWS, FROM, MONTH, TO } from '../finance.fixtures'
import { ContractIncomeSection } from './contract-income-section'

const meta = {
  title: 'Domains/Finance/ContractIncomeSection',
  component: ContractIncomeSection,
  args: { month: MONTH }
} satisfies Meta<typeof ContractIncomeSection>

export default meta
type Story = StoryObj<typeof meta>

const seeded = (rows: unknown[]): ReturnType<typeof withSeed> =>
  withSeed([[['finance', 'income', { from: FROM, to: TO }], rows]])

export const WithPayments: Story = { decorators: [seeded(CONTRACT_ROWS)] }
export const NoPayments: Story = { decorators: [seeded([])] }
