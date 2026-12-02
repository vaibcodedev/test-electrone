import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApplicationCard } from './application-card'
import { APPLICATION, APPLICATION_BARE, BOARDS, NOW } from '../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Applications/ApplicationCard',
  component: ApplicationCard,
  args: { application: APPLICATION, board: BOARDS[0], now: NOW },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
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
export const Dragging: Story = { args: { dragging: true } }
export const LongTitle: Story = {
  args: {
    application: {
      ...APPLICATION,
      title: 'Senior Full-Stack Engineer (React, Node.js, GraphQL, AWS) у розподілену команду',
      companyName: 'Міжнародна технологічна корпорація «Горизонт-Плюс»'
    }
  }
}
