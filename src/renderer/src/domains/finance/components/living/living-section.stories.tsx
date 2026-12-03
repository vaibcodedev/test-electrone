import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { LIMITS, LIVING_ROWS, MONTH } from '../finance.fixtures'
import { LivingSection } from './living-section'

const meta = {
  title: 'Domains/Finance/LivingSection',
  component: LivingSection,
  args: { month: MONTH }
} satisfies Meta<typeof LivingSection>

export default meta
type Story = StoryObj<typeof meta>

const seedRows = (rows: typeof LIVING_ROWS, limits: typeof LIMITS): ReturnType<typeof seeded> =>
  seeded([
    [
      ['finance', 'living', { month: MONTH }],
      { month: MONTH, rows, budget: { UAH: 8000, USD: 100 }, spent: { UAH: 7300, USD: 40 } }
    ],
    [['finance', 'livingLimits', null], limits]
  ])

export const WithLimits: Story = { decorators: [seedRows(LIVING_ROWS, LIMITS)] }
export const NoLimits: Story = { decorators: [seedRows([], [])] }
