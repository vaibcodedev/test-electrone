import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BALANCES } from '../../plans.fixtures'
import { BalancesNote } from './balances-note'

const meta = {
  title: 'Domains/Finance/Plans/BalancesNote',
  component: BalancesNote,
  args: { balances: BALANCES },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof BalancesNote>

export default meta
type Story = StoryObj<typeof meta>

export const WithBalances: Story = {}
/** No balances: renders nothing. */
export const None: Story = { args: { balances: [] } }
