import type { Meta, StoryObj } from '@storybook/react-vite'
import { CalendarStub } from './calendar-stub'

const meta = {
  title: 'Common/Feedback/CalendarStub',
  component: CalendarStub,
  decorators: [
    (Story) => (
      <div className="flex h-[720px] flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CalendarStub>

export default meta
type Story = StoryObj<typeof meta>

/** This month: the header, the weekday row and the weeks of the month filling the height. */
export const ThisMonth: Story = {}
