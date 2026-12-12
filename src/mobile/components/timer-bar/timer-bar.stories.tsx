import type { Meta, StoryObj } from '@storybook/react-vite'
import { TimerBar } from './timer-bar'

const NOW = new Date(2026, 11, 11, 17, 0).getTime()

const meta = {
  title: 'Mobile/TimerBar',
  component: TimerBar,
  args: {
    now: NOW,
    onStop: () => undefined,
    onDiscard: () => undefined,
    timer: {
      op: 'project.time',
      id: 'p1',
      section: 'clients',
      key: 'p-p1',
      title: 'SaaS dashboard',
      startedAt: NOW - (65 * 60 + 9) * 1000
    }
  }
} satisfies Meta<typeof TimerBar>

export default meta
type Story = StoryObj<typeof meta>

export const Running: Story = {}

export const Forgotten: Story = {
  args: {
    timer: {
      op: 'checklist.time',
      id: 'c1',
      section: 'checklists',
      key: 'c1',
      title: 'Bloom Store — запуск з дуже довгою назвою, що не влазить',
      startedAt: NOW - 13 * 3600_000
    }
  }
}

/** «Стоп» of a forgotten timer asks first: record all of it, or stop without recording. */
export const ForgottenAsked: Story = {
  args: { ...Forgotten.args, confirm: true }
}
