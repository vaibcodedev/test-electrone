import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { BALANCES } from '../plans.fixtures'
import { BalancesDialog } from './balances-dialog'

const meta = {
  title: 'Domains/Finance/Plans/BalancesDialog',
  component: BalancesDialog,
  args: { open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof BalancesDialog>

export default meta
type Story = StoryObj<typeof meta>

export const WithBalances: Story = {
  decorators: [seeded([[['plans', 'balances', null], BALANCES]])]
}
export const Empty: Story = {}
