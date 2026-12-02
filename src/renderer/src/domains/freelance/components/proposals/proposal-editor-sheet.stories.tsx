import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProposalEditorSheet } from './proposal-editor-sheet'
import { PLATFORM, PROPOSAL } from '../freelance.fixtures'
import { seed } from '../freelance.decorators'

const meta = {
  title: 'Domains/Freelance/Proposals/ProposalEditorSheet',
  component: ProposalEditorSheet,
  args: { proposalId: 'pr1', platform: PLATFORM, onClose: () => undefined }
} satisfies Meta<typeof ProposalEditorSheet>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = { decorators: [seed([[['proposals', 'get', 'pr1'], PROPOSAL]])] }
/** The record is still loading. */
export const Loading: Story = {}
export const Closed: Story = { args: { proposalId: null } }
