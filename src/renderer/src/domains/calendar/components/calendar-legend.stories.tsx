import type { Meta, StoryObj } from '@storybook/react-vite'
import { ITEMS } from './calendar.fixtures'
import { CalendarLegend } from './calendar-legend'

const meta = {
  title: 'Domains/Calendar/CalendarLegend',
  component: CalendarLegend,
  args: { items: ITEMS }
} satisfies Meta<typeof CalendarLegend>

export default meta
type Story = StoryObj<typeof meta>

export const AllSources: Story = {}
export const EventsOnly: Story = { args: { items: ITEMS.filter((i) => i.source === 'event') } }
export const Empty: Story = { args: { items: [] } }
