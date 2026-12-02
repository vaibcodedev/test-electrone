import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CutNote } from './cut-note'
import { StageItem } from './stage-item'
import { STAGE_ROWS } from '../jobs.fixtures'

/** A stage row of «Співбесіди» (upcoming and past) and the «показано перші…» note. */
const meta = {
  title: 'Domains/Jobs/Interviews/StageItem',
  component: StageItem,
  args: { stage: STAGE_ROWS[0] },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StageItem>

export default meta
type Story = StoryObj<typeof meta>

export const Upcoming: Story = {}
export const Past: Story = { args: { stage: STAGE_ROWS[1], past: true } }
export const TestTaskDeadline: Story = {
  args: {
    stage: {
      ...STAGE_ROWS[0],
      kind: 'test_task',
      at: null,
      deadlineAt: Date.now() + 3 * 86_400_000,
      location: ''
    }
  }
}
export const Cut: Story = {
  render: (): ReactElement => (
    <CutNote where="у календарі" label="Відкрити календар" onClick={() => undefined} />
  )
}
