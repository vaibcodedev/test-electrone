import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { ACTIVE } from '@/components/common/record/time-section/time-section.fixtures'
import { TimerPill } from './timer-pill'

/** The running timer in the title bar: the record's title, the running time, ■. */
const meta = {
  title: 'Common/Record/Timer/TimerPill',
  component: TimerPill,
  decorators: [
    (Story): ReactElement => (
      <div className="flex items-center gap-2 rounded-3xl bg-frame p-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TimerPill>

export default meta
type Story = StoryObj<typeof meta>

export const Running: Story = { decorators: [seeded([[['timer', 'running', null], ACTIVE]])] }
export const LongTitle: Story = {
  decorators: [
    seeded([
      [
        ['timer', 'running', null],
        { ...ACTIVE, title: 'Дуже довга назва проєкту, яка не влазить у заголовок вікна' }
      ]
    ])
  ]
}
/** No timer — nothing in the title bar. */
export const Idle: Story = {}
