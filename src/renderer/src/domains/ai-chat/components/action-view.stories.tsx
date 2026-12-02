import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CHECKLIST_ACTION, PROPOSALS, SNIPPET_ACTION } from '../ai-chat.fixtures'
import { ActionBody } from './action-view'

const meta = {
  title: 'Domains/AiChat/ActionBody',
  component: ActionBody,
  args: { action: PROPOSALS.checklist.action, preview: PROPOSALS.checklist.preview },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-xl flex-col gap-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ActionBody>

export default meta
type Story = StoryObj<typeof meta>

export const Checklist: Story = { args: { action: CHECKLIST_ACTION } }
export const Snippet: Story = { args: { action: SNIPPET_ACTION, preview: PROPOSALS.note.preview } }
export const Card: Story = {
  args: { action: PROPOSALS.card.action, preview: PROPOSALS.card.preview }
}
