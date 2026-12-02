import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CARD_ACTION, EVENT_ACTION, IDEA_ACTION, SNIPPET_ACTION } from '../ai-chat.fixtures'
import { ActionEditor } from './action-editor'

const meta = {
  title: 'Domains/AiChat/ActionEditor',
  component: ActionEditor,
  args: { action: IDEA_ACTION, raw: {}, onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ActionEditor>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}
export const Snippet: Story = { args: { action: SNIPPET_ACTION } }
export const CardWithChecks: Story = { args: { action: CARD_ACTION } }
export const Event: Story = { args: { action: EVENT_ACTION } }
/** A cleared required field is shown as the person left it. */
export const EmptyTitle: Story = { args: { raw: { title: '' } } }
