import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { MANY_TAGS, MONSTER_TEXT, MONSTER_TITLE } from '@/lib/storybook/sample-data'
import { IDEA, IDEA_DROPPED, IDEA_INBOX, IDEA_ON_BOARD } from '../ideas.fixtures'
import { ideaMenu } from '../model/menu'
import { IdeaTile } from './idea-tile'

const noop = (): void => undefined
const MONSTER = { ...IDEA_ON_BOARD, title: MONSTER_TITLE, body: MONSTER_TEXT, tags: MANY_TAGS }

const meta = {
  title: 'Domains/Ideas/IdeaTile',
  component: IdeaTile,
  args: {
    idea: IDEA,
    active: false,
    onOpen: noop,
    menu: bindMenu(ideaMenu, IDEA, { onOpen: noop })
  },
  decorators: [
    // One grid column (the page's grid starts at 248 px).
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof IdeaTile>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
export const OnBoard: Story = { args: { idea: IDEA_ON_BOARD } }
export const Dropped: Story = { args: { idea: IDEA_DROPPED } }
/** Just captured: title only, «Опису ще немає». */
export const Minimal: Story = { args: { idea: IDEA_INBOX } }
/** 200-character title without spaces, 50 000 characters of text, 12 tags. */
export const Extreme: Story = { args: { idea: MONSTER } }
export const Selected: Story = { args: { active: true } }
export const Skeleton: Story = {
  render: (): ReactElement => <RecordCardSkeleton density="compact" className={TEXT_TILE.card} />
}
