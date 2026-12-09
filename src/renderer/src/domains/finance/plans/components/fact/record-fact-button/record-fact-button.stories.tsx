import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT } from '../../plans.fixtures'
import { RecordFactButton } from './'

/** «Відкласти» / «Внести платіж» of a plan's «Факт». */
const meta = {
  title: 'Domains/Finance/Plans/RecordFactButton',
  component: RecordFactButton,
  args: { payoff: false, debts: [], onSave: () => undefined, onPay: () => undefined }
} satisfies Meta<typeof RecordFactButton>

export default meta
type Story = StoryObj<typeof meta>

export const Save: Story = {}
export const OneDebt: Story = { args: { payoff: true, debts: CONTEXT.debts.slice(0, 1) } }
/** Several debts: a menu with each one's balance. */
export const SeveralDebts: Story = { args: { payoff: true, debts: CONTEXT.debts } }
