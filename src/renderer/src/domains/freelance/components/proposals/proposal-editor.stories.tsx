import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { ProposalEditor } from './proposal-editor'
import { PLATFORM, PROPOSAL, PROPOSAL_BARE } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Freelance/Proposals/ProposalEditor',
  component: ProposalEditor,
  args: { proposal: PROPOSAL, platform: PLATFORM, onClose: () => undefined },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <Sheet open modal={false}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-full gap-0 p-0 sm:max-w-160"
        >
          <Story />
        </SheetContent>
      </Sheet>
    )
  ]
} satisfies Meta<typeof ProposalEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Sent: Story = {}
export const NewDraft: Story = { args: { proposal: PROPOSAL_BARE } }
export const Replied: Story = {
  args: { proposal: { ...PROPOSAL, status: 'replied', repliedAt: Date.now() - 86_400_000 } }
}
