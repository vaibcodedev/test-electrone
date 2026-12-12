import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimerControl } from './timer-control'

const target = {
  op: 'project.time',
  id: 'p1',
  section: 'clients',
  key: 'p-p1',
  title: 'SaaS dashboard'
} as const

const meta = {
  title: 'Mobile/TimerControl',
  component: TimerControl,
  args: {
    target,
    timer: null,
    onStart: () => undefined,
    onStop: () => undefined,
    onDiscard: () => undefined
  }
} satisfies Meta<typeof TimerControl>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}

export const RunningHere: Story = {
  args: { timer: { ...target, startedAt: Date.now() - 754_000 } }
}

export const RunningElsewhere: Story = {
  args: {
    timer: {
      op: 'checklist.time',
      id: 'c1',
      section: 'checklists',
      key: 'c1',
      title: 'Перед релізом',
      startedAt: Date.now() - 60_000
    }
  }
}

/** Running here for 13 hours: «Стоп» asks before sending it all. */
export const ForgottenHere: Story = {
  args: { timer: { ...target, startedAt: Date.now() - 13 * 3600_000 } }
}
