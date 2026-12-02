import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROPOSALS } from '../ai-chat.fixtures'
import { RecordPreview } from './record-preview'

const meta = {
  title: 'Domains/AiChat/RecordPreview',
  component: RecordPreview,
  args: { action: PROPOSALS.idea.action, preview: PROPOSALS.idea.preview },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RecordPreview>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}
export const Card: Story = {
  args: { action: PROPOSALS.card.action, preview: PROPOSALS.card.preview }
}
export const Event: Story = {
  args: { action: PROPOSALS.event.action, preview: PROPOSALS.event.preview }
}
export const Append: Story = {
  args: { action: PROPOSALS.append.action, preview: PROPOSALS.append.preview }
}
