import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewProposalAction } from './new-proposal-action'
import { PLATFORM, PLATFORMS } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Overview/NewProposalAction',
  component: NewProposalAction,
  args: { platforms: PLATFORMS }
} satisfies Meta<typeof NewProposalAction>

export default meta
type Story = StoryObj<typeof meta>

/** Several platforms: a split button with the platform menu. */
export const Several: Story = {}
export const Single: Story = { args: { platforms: [PLATFORM] } }
/** No platforms: draws nothing. */
export const None: Story = { args: { platforms: [] } }
