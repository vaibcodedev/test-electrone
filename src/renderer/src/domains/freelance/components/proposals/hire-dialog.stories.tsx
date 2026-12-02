import type { Meta, StoryObj } from '@storybook/react-vite'
import { HireDialog } from './hire-dialog'
import { PLATFORM, PLATFORM_NO_CREDITS, PROPOSAL, PROPOSAL_BARE } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Proposals/HireDialog',
  component: HireDialog,
  args: { open: true, onOpenChange: () => undefined, proposal: PROPOSAL, platform: PLATFORM }
} satisfies Meta<typeof HireDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Fixed: Story = {}
export const Hourly: Story = {
  args: { proposal: { ...PROPOSAL, bidType: 'hourly', bidAmount: 35 } }
}
export const NoAmountYet: Story = { args: { proposal: PROPOSAL_BARE } }
export const DirectPlatform: Story = { args: { platform: PLATFORM_NO_CREDITS } }
export const Closed: Story = { args: { open: false } }
