import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { MANY_TAGS, MONSTER_TEXT, MONSTER_TITLE } from '@/lib/storybook/sample-data'
import { CLAUDE_EMPTY, CLAUDE_PROMPT, CLAUDE_SKILL } from '../claude.fixtures'
import { claudeMenu } from '../model/menu'
import { ClaudeTile } from './claude-tile'

const noop = (): void => undefined
const MONSTER = {
  ...CLAUDE_PROMPT,
  title: MONSTER_TITLE,
  summary: '',
  content: MONSTER_TEXT,
  tags: MANY_TAGS
}

const meta = {
  title: 'Domains/Claude/ClaudeTile',
  component: ClaudeTile,
  args: {
    item: CLAUDE_PROMPT,
    active: false,
    showKind: true,
    onOpen: noop,
    onCopied: noop,
    menu: bindMenu(claudeMenu, CLAUDE_PROMPT, { onOpen: noop })
  },
  decorators: [
    // One grid column (the page's grid starts at 248 px).
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ClaudeTile>

export default meta
type Story = StoryObj<typeof meta>

/** A prompt that worked: «Працює» and «Скопіювати». */
export const Filled: Story = {}
export const Skill: Story = { args: { item: CLAUDE_SKILL } }
/** Filtered by kind: no type badge. */
export const WithoutKind: Story = { args: { showKind: false } }
export const Minimal: Story = { args: { item: CLAUDE_EMPTY } }
/** 200-character title without spaces, a 50 000-character prompt, 12 tags. */
export const Extreme: Story = { args: { item: MONSTER } }
export const Selected: Story = { args: { active: true } }
export const Skeleton: Story = {
  render: (): ReactElement => <RecordCardSkeleton density="compact" className={TEXT_TILE.card} />
}
