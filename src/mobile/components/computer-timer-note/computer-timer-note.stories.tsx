import type { Meta, StoryObj } from '@storybook/react-vite'
import { ComputerTimerNote } from './computer-timer-note'

const AS_OF = new Date(2026, 11, 11, 17, 2).getTime()

const meta = {
  title: 'Mobile/ComputerTimerNote',
  component: ComputerTimerNote,
  args: {
    asOf: AS_OF,
    timer: { type: 'project', id: 'p1', title: 'SaaS dashboard', startedAt: AS_OF - 177 * 60_000 }
  }
} satisfies Meta<typeof ComputerTimerNote>

export default meta
type Story = StoryObj<typeof meta>

export const InRecord: Story = {}

export const OnHome: Story = { args: { href: '#/s/clients/p-p1' } }
