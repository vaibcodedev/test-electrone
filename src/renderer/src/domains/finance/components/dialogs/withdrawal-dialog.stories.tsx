import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MID_MONTH, OVERVIEW, WITHDRAWAL } from '../finance.fixtures'
import { WithdrawalDialog } from './withdrawal-dialog'

const PLATFORMS = [
  { id: 'pl1', name: 'Upwork', currency: 'USD', archived: false },
  { id: 'pl2', name: 'Payoneer', currency: 'USD', archived: false }
]

const meta = {
  title: 'Domains/Finance/WithdrawalDialog',
  component: WithdrawalDialog,
  args: { open: true, onOpenChange: () => undefined, defaultAt: MID_MONTH },
  decorators: [
    withSeed([
      [['platforms', 'list', { includeArchived: true }], PLATFORMS],
      [['finance', 'overview', null], OVERVIEW],
      [['finance', 'withdrawals', null], [WITHDRAWAL]]
    ])
  ]
} satisfies Meta<typeof WithdrawalDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Create: Story = {}
export const Edit: Story = { args: { withdrawal: WITHDRAWAL } }
