import type { Meta, StoryObj } from '@storybook/react-vite'
import { WEEK } from '../review.fixtures'
import { WeekSwitcher } from './week-switcher'

const meta = {
  title: 'Domains/Review/WeekSwitcher',
  component: WeekSwitcher,
  args: { week: WEEK, isCurrent: false, onShift: () => undefined, onToCurrent: () => undefined }
} satisfies Meta<typeof WeekSwitcher>

export default meta
type Story = StoryObj<typeof meta>

export const PastWeek: Story = {}
export const CurrentWeek: Story = { args: { isCurrent: true } }
