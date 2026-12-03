import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SortableRecordCardOverlay } from '@/components/common/record/record-card'
import { bindMenu, RecordMenuHost } from '@/components/common/record-menu'
import { applicationMenu } from '../../model/application-menu'
import { ApplicationCard } from './application-card'
import { APPLICATION, APPLICATION_BARE, BOARDS, NOW } from '../jobs.fixtures'

const open = (): void => undefined

/** On a pipeline column's surface (the card is `accent="nested"`), with «⋯» and the stretched link. */
const meta = {
  title: 'Domains/Jobs/Applications/ApplicationCard',
  component: ApplicationCard,
  args: {
    application: APPLICATION,
    board: BOARDS[0],
    now: NOW,
    onOpen: open,
    menu: bindMenu(applicationMenu, APPLICATION, { onOpen: open })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-65 rounded-3xl bg-surface px-2.5 py-3">
        <Story />
        <RecordMenuHost />
      </div>
    )
  ]
} satisfies Meta<typeof ApplicationCard>

export default meta
type Story = StoryObj<typeof meta>

export const Interview: Story = {}
export const Saved: Story = { args: { application: APPLICATION_BARE, board: undefined } }
export const NeedsSchedule: Story = {
  args: { application: { ...APPLICATION, nextStage: { id: 's9', kind: 'technical', at: null } } }
}
export const Offer: Story = { args: { application: { ...APPLICATION, status: 'offer' } } }
export const Rejected: Story = {
  args: { application: { ...APPLICATION, status: 'rejected', nextStage: null } }
}
export const LongText: Story = {
  args: {
    application: {
      ...APPLICATION,
      title: 'Senior Full-Stack Engineer (React, Node.js, GraphQL, AWS) у розподілену команду',
      company: 'Міжнародна технологічна корпорація «Горизонт-Плюс»',
      salaryMin: 9_000_000,
      salaryMax: 10_000_000
    }
  }
}
/** The placeholder left in the column while the card is dragged. */
export const Dragging: Story = {
  render: (args): ReactElement => (
    <div data-dragging="">
      <ApplicationCard {...args} />
    </div>
  )
}
/** The copy under the pointer (DragOverlay): no «⋯», nothing to press. */
export const Overlay: Story = {
  args: { onOpen: undefined, menu: undefined },
  render: (args): ReactElement => (
    <SortableRecordCardOverlay>
      <ApplicationCard {...args} />
    </SortableRecordCardOverlay>
  )
}
