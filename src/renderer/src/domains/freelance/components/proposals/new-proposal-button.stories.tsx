import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewProposalButton } from './new-proposal-button'
import { PLATFORM } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Proposals/NewProposalButton',
  component: NewProposalButton,
  args: {
    platform: PLATFORM,
    open: true,
    onOpenChange: () => undefined,
    onCreated: () => undefined
  }
} satisfies Meta<typeof NewProposalButton>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {}
export const Closed: Story = { args: { open: false } }
