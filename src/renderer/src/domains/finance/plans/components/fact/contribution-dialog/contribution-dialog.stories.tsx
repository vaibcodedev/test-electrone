import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTRIBUTION, PLAN_SAVE } from '../../plans.fixtures'
import { ContributionDialog } from './contribution-dialog'

const meta = {
  title: 'Domains/Finance/Plans/ContributionDialog',
  component: ContributionDialog,
  args: {
    open: true,
    onOpenChange: () => undefined,
    plan: PLAN_SAVE,
    currency: 'UAH',
    contribution: null
  }
} satisfies Meta<typeof ContributionDialog>

export default meta
type Story = StoryObj<typeof meta>

export const New: Story = {}
export const Edit: Story = { args: { contribution: CONTRIBUTION } }
