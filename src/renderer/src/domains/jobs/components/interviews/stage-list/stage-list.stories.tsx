import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { StageWithApplication } from '@shared/domain/jobs'
import { STAGE_ROWS } from '../../jobs.fixtures'
import { StageList } from './'

const many = (count: number): StageWithApplication[] =>
  Array.from({ length: count }, (_, i) => ({ ...STAGE_ROWS[0], id: `s${i}` }))

/** One group of upcoming stages on «Співбесіди». A long one renders only the rows near the screen. */
const meta = {
  title: 'Domains/Jobs/Interviews/StageList',
  component: StageList,
  decorators: [
    (Story): ReactElement => (
      <div data-windowed-scroller className="h-96 max-w-2xl overflow-y-auto">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StageList>

export default meta
type Story = StoryObj<typeof meta>

export const Few: Story = { args: { stages: many(3) } }
export const Long: Story = { args: { stages: many(100) } }
