import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { PlanDraftField } from './plan-draft-field'

const meta = {
  title: 'Domains/Finance/Plans/PlanDraftField',
  component: PlanDraftField,
  args: { onFill: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlanDraftField>

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {
  decorators: [withSeed([[['ai', 'status', null], { ready: true }]])]
}
/** AI is not set up: the field is hidden. */
export const AiOff: Story = {}
