import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { MANY_TAGS, MONSTER_TEXT, MONSTER_TITLE } from '@/lib/storybook/sample-data'
import { FIX, FIX_EMPTY, FIX_LONG, FIX_OPEN } from '../fixes.fixtures'
import { fixMenu } from '../model/menu'
import { FixTile } from './fix-tile'

const noop = (): void => undefined
const MONSTER = {
  ...FIX_LONG,
  title: MONSTER_TITLE,
  errorText: MONSTER_TEXT,
  solution: MONSTER_TEXT,
  tags: MANY_TAGS
}

const meta = {
  title: 'Domains/Fixes/FixTile',
  component: FixTile,
  args: { fix: FIX, active: false, onOpen: noop, menu: bindMenu(fixMenu, FIX, { onOpen: noop }) },
  decorators: [
    // One grid column (the page's grid starts at 248 px).
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FixTile>

export default meta
type Story = StoryObj<typeof meta>

/** Solved: the error's first line in mono and the solution. */
export const Filled: Story = {}
/** Not solved yet: «Не вирішено», no solution. */
export const Open: Story = { args: { fix: FIX_OPEN } }
export const Minimal: Story = { args: { fix: FIX_EMPTY } }
/** 200-character title, 50 000 characters of error and solution, 12 tags. */
export const Extreme: Story = { args: { fix: MONSTER } }
export const Selected: Story = { args: { fix: FIX_OPEN, active: true } }
export const Skeleton: Story = {
  render: (): ReactElement => <RecordCardSkeleton density="compact" className={TEXT_TILE.card} />
}
