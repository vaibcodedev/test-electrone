import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BANK_RATES } from '../rates.fixtures'
import { RatesTable } from './'

const meta = {
  title: 'Domains/Finance/RatesTable',
  component: RatesTable,
  args: { rates: BANK_RATES },
  decorators: [
    (Story): ReactElement => (
      <div className="w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RatesTable>

export default meta
type Story = StoryObj<typeof meta>

export const FromMonobank: Story = {}
/** The NBU answered instead: one official price for selling and buying. */
export const FromNbu: Story = {
  args: { rates: BANK_RATES.map((r) => ({ ...r, buy: r.sell, source: 'nbu' as const })) }
}
