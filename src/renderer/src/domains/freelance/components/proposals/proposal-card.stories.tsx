import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SortableRecordCardOverlay } from '@/components/common/record/record-card'
import { bindMenu, RecordMenuHost } from '@/components/common/record-menu'
import { proposalMenu } from '../../model/proposal-menu'
import { ProposalCard } from './proposal-card'
import { NOW, PROPOSAL, PROPOSAL_BARE } from '../freelance.fixtures'

const open = (): void => undefined

/** On a pipeline column's surface (the card is `accent="nested"`), with «⋯» and the stretched link. */
const meta = {
  title: 'Domains/Freelance/Proposals/ProposalCard',
  component: ProposalCard,
  args: {
    proposal: PROPOSAL,
    currency: 'USD',
    now: NOW,
    creditsName: 'Connects',
    onOpen: open,
    menu: bindMenu(proposalMenu, PROPOSAL, { onOpen: open })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-65 rounded-3xl bg-surface px-2.5 py-3">
        <Story />
        <RecordMenuHost />
      </div>
    )
  ]
} satisfies Meta<typeof ProposalCard>

export default meta
type Story = StoryObj<typeof meta>

export const Sent: Story = {}
export const Starred: Story = { args: { proposal: { ...PROPOSAL, starred: true } } }
export const Hourly: Story = {
  args: { proposal: { ...PROPOSAL, bidType: 'hourly', bidAmount: 35 } }
}
export const Draft: Story = { args: { proposal: PROPOSAL_BARE } }
export const NoCredits: Story = { args: { creditsName: undefined } }
export const LongText: Story = {
  args: {
    proposal: {
      ...PROPOSAL,
      starred: true,
      jobTitle: 'Масштабний проєкт '.repeat(8),
      jobDescription: 'Дуже довгий опис вакансії. '.repeat(20),
      niche: 'Дуже-довга-ніша-без-пробілів-яка-не-вміщується',
      bidAmount: 125_000
    }
  }
}
/** The placeholder left in the column while the card is dragged. */
export const Dragging: Story = {
  render: (args): ReactElement => (
    <div data-dragging="">
      <ProposalCard {...args} />
    </div>
  )
}
/** The copy under the pointer (DragOverlay): no «⋯», nothing to press. */
export const Overlay: Story = {
  args: { onOpen: undefined, menu: undefined },
  render: (args): ReactElement => (
    <SortableRecordCardOverlay>
      <ProposalCard {...args} />
    </SortableRecordCardOverlay>
  )
}
