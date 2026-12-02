import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EventDate } from './event-date'

const NOW = new Date(2026, 10, 25, 15, 30).getTime()

const meta = {
  title: 'Common/Data/EventDate',
  component: EventDate,
  args: { when: NOW }
} satisfies Meta<typeof EventDate>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Variants: Story = {
  render: (): ReactElement => (
    <div className="flex h-20 items-stretch gap-3">
      <EventDate when={NOW} />
      <EventDate when={NOW} withTime={false} />
      <EventDate when={NOW} label="Пн" title="25 листопада" />
      <EventDate when={null} />
      <EventDate when={NOW} className="bg-card ring-1 ring-border" />
    </div>
  )
}
