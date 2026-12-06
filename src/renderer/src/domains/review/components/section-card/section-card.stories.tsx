import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SECTION_SMALL, SECTION_WORK, SERIES, WEEK } from '../../review.fixtures'
import { SectionCard } from './'

const meta = {
  title: 'Domains/Review/SectionCard',
  component: SectionCard,
  args: { section: SECTION_WORK, wide: false },
  decorators: [
    (Story): ReactElement => (
      <div className="@container/page-grid grid w-3xl grid-cols-2 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SectionCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const TwoMetrics: Story = { args: { section: SECTION_SMALL } }
export const Wide: Story = { args: { wide: true } }
export const WithTrends: Story = { args: { series: SERIES, week: WEEK, wide: true } }
