import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMenuHost } from '@/components/common/record-menu'
import { seeded } from '@/lib/storybook/seed'
import { GOAL, GOAL_PROGRESS } from '../../freelance.fixtures'
import { OverviewGoal } from './'

const meta = {
  title: 'Domains/Freelance/Overview/OverviewGoal',
  component: OverviewGoal,
  args: { g: GOAL_PROGRESS, platformName: 'Upwork' },
  decorators: [
    seeded([[['goals', 'list', null], [GOAL]]]),
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
        <RecordMenuHost />
      </div>
    )
  ]
} satisfies Meta<typeof OverviewGoal>

export default meta
type Story = StoryObj<typeof meta>

/** Right click or «⋯»: the menu of «Цілі»; the name opens that page. */
export const Default: Story = {}
