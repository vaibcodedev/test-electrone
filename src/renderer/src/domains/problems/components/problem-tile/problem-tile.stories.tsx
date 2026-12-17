import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { MANY_TAGS, MONSTER_TEXT, MONSTER_TITLE } from '@/lib/storybook/sample-data'
import { PROBLEM, PROBLEM_EMPTY, PROBLEM_LONG, PROBLEM_OPEN } from '../../problems.fixtures'
import { problemMenu } from '../../model/menu'
import { ProblemTile } from '.'

const noop = (): void => undefined
const MONSTER = {
  ...PROBLEM_LONG,
  title: MONSTER_TITLE,
  errorText: MONSTER_TEXT,
  solution: MONSTER_TEXT,
  tags: MANY_TAGS
}

const meta = {
  title: 'Domains/Problems/ProblemTile',
  component: ProblemTile,
  args: {
    problem: PROBLEM,
    active: false,
    onOpen: noop,
    menu: bindMenu(problemMenu, PROBLEM, { onOpen: noop })
  },
  decorators: [
    // One grid column (the page's grid starts at 248 px).
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProblemTile>

export default meta
type Story = StoryObj<typeof meta>

/** Solved: the error's first line in mono and the solution. */
export const Filled: Story = {}
/** Not solved yet: «Шукаю рішення», no solution. */
export const Open: Story = { args: { problem: PROBLEM_OPEN } }
export const Minimal: Story = { args: { problem: PROBLEM_EMPTY } }
/** 200-character title, 50 000 characters of error and solution, 12 tags. */
export const Extreme: Story = { args: { problem: MONSTER } }
export const Selected: Story = { args: { problem: PROBLEM_OPEN, active: true } }
export const Skeleton: Story = {
  render: (): ReactElement => <RecordCardSkeleton density="compact" className={TEXT_TILE.card} />
}
