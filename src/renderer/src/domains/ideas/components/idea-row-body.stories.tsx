import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { IDEA, IDEA_INBOX, IDEA_ON_BOARD } from '../ideas.fixtures'
import { IdeaRowBody } from './idea-row-body'

const meta = {
  title: 'Domains/Ideas/IdeaRowBody',
  component: IdeaRowBody,
  args: { idea: IDEA, active: false },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96 rounded-2xl border p-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IdeaRowBody>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Inbox: Story = { args: { idea: IDEA_INBOX } }
export const OnBoard: Story = { args: { idea: IDEA_ON_BOARD } }
export const OnInk: Story = {
  args: { active: true },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96 rounded-2xl bg-ink p-3 text-ink-foreground">
        <Story />
      </div>
    )
  ]
}
