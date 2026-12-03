import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { RESULT_SAVE, RESULT_SHORT } from '../../plans.fixtures'
import { PlanExplain } from './plan-explain'

const meta = {
  title: 'Domains/Finance/Plans/PlanExplain',
  component: PlanExplain,
  args: { r: RESULT_SAVE },
  decorators: [
    (Story): ReactElement => (
      <div className="w-130">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlanExplain>

export default meta
type Story = StoryObj<typeof meta>

const aiReady = seeded([[['ai', 'status', null], { ready: true }]])

/** AI is set up: the «Пояснити розрахунок» button shows (it sends nothing before the preview). */
export const Ready: Story = { decorators: [aiReady] }
export const NotFitting: Story = { args: { r: RESULT_SHORT }, decorators: [aiReady] }
/** AI is not set up: the block is hidden. */
export const AiOff: Story = {}
