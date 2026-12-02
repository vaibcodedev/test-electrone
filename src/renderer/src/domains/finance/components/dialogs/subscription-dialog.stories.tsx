import type { Meta, StoryObj } from '@storybook/react-vite'
import { MONTH, SUBSCRIPTION } from '../finance.fixtures'
import { SubscriptionDialog } from './subscription-dialog'

const meta = {
  title: 'Domains/Finance/SubscriptionDialog',
  component: SubscriptionDialog,
  args: { open: true, onOpenChange: () => undefined, month: MONTH }
} satisfies Meta<typeof SubscriptionDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Create: Story = {}
export const Edit: Story = { args: { subscription: SUBSCRIPTION } }
export const FromAccess: Story = {
  args: { prefill: { title: 'Домен клієнта', url: 'https://registrar.example' }, payerChoice: true }
}
