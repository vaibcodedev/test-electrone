import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEBT_CARD, DEBT_OWED, HISTORY } from '../debts.fixtures'
import { EntryDialog } from './entry-dialog'

const meta = {
  title: 'Domains/Finance/Debts/EntryDialog',
  component: EntryDialog,
  args: {
    open: true,
    onOpenChange: () => undefined,
    debt: DEBT_CARD,
    history: HISTORY,
    entry: null,
    kind: 'repay'
  }
} satisfies Meta<typeof EntryDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Repay: Story = {}
export const Borrow: Story = { args: { kind: 'borrow' } }
export const Interest: Story = { args: { kind: 'interest' } }
export const Reconcile: Story = { args: { kind: 'reconcile' } }
export const EditEntry: Story = { args: { entry: HISTORY[0], kind: 'repay' } }
export const OwedDirection: Story = { args: { debt: DEBT_OWED, history: [] } }
