import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { CLAUDE_EMPTY, CLAUDE_LONG, CLAUDE_PROMPT, CLAUDE_SKILL } from '../../claude.fixtures'
import { claudeMenu } from '../../model/menu'
import { ClaudeRow } from './'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Claude/ClaudeRow',
  component: ClaudeRow,
  args: {
    item: CLAUDE_PROMPT,
    active: false,
    showKind: true,
    onOpen: noop,
    onCopied: noop,
    menu: bindMenu(claudeMenu, CLAUDE_PROMPT, { onOpen: noop })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ClaudeRow>

export default meta
type Story = StoryObj<typeof meta>

/** A prompt that worked: with the copy button. */
export const Prompt: Story = {}
export const Active: Story = { args: { active: true } }
export const Skill: Story = { args: { item: CLAUDE_SKILL } }
/** Filtered by kind: the kind badge is hidden. */
export const WithoutKind: Story = { args: { showKind: false } }
export const NearlyEmpty: Story = { args: { item: CLAUDE_EMPTY } }
export const LongText: Story = { args: { item: CLAUDE_LONG } }
/** An open row without text: the same words, on ink. */
export const NearlyEmptyActive: Story = { args: { item: CLAUDE_EMPTY, active: true } }
