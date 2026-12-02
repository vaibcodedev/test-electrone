import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { APPLIED, BLOCKED, DISMISSED, PROPOSALS } from '../ai-chat.fixtures'
import { ActionCard } from './action-card'

const meta = {
  title: 'Domains/AiChat/ActionCard',
  component: ActionCard,
  args: { action: PROPOSALS.idea, chatId: 'chat1', messageId: 'm4' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ActionCard>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}
export const Note: Story = { args: { action: PROPOSALS.note } }
export const CardWithChecks: Story = { args: { action: PROPOSALS.card } }
export const Event: Story = { args: { action: PROPOSALS.event } }
export const Checklist: Story = { args: { action: PROPOSALS.checklist } }
export const AppendToRecord: Story = { args: { action: PROPOSALS.append } }
/** Applied: folds into one line with «Відкрити». */
export const Applied: Story = { args: { action: APPLIED } }
/** Cancelled: one line with «Повернути». */
export const Dismissed: Story = { args: { action: DISMISSED } }
/** «Застосувати» is off, the card says why. */
export const Blocked: Story = { args: { action: BLOCKED } }
