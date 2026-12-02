import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CLAUDE_EMPTY, CLAUDE_PROMPT, CLAUDE_SKILL } from '../claude.fixtures'
import { ClaudeDetail } from './claude-detail'

const meta = {
  title: 'Domains/Claude/ClaudeDetail',
  component: ClaudeDetail,
  args: { item: CLAUDE_PROMPT, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-160 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ClaudeDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Prompt: Story = {}
export const Skill: Story = { args: { item: CLAUDE_SKILL } }
export const NearlyEmpty: Story = { args: { item: CLAUDE_EMPTY } }
