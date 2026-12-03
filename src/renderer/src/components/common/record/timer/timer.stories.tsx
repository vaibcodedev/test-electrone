import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { ACTIVE } from '@/components/common/record/time-section/time-section.fixtures'
import { TimerPill } from './timer-pill'
import { TimerButton } from './timer-button'
import { IdleDialog } from './idle-dialog'

const running = seeded([[['timer', 'running', null], ACTIVE]])

/** The app-wide timer: the title-bar pill, a record's ▶ / ■ and the «Вас не було» question. */
const meta = {
  title: 'Common/Record/Timer',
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

/** In the title bar: the record's title, the running time, ■. */
export const Pill: Story = { decorators: [running] }
export const PillLongTitle: Story = {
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
export const PillIdle: Story = {}

/** ▶ «Таймер» of a card that is not being timed (another record's timer is running). */
export const ButtonOtherRunning: Story = {
  decorators: [running],
  render: (): ReactElement => <TimerButton target={{ type: 'card', id: 'c1' }} />
}
/** ■ with the time: this record's timer. */
export const ButtonRunningHere: Story = {
  decorators: [running],
  render: (): ReactElement => <TimerButton target={{ type: 'project', id: ACTIVE.entityId }} />
}
export const ButtonNothingRunning: Story = {
  render: (): ReactElement => <TimerButton target={{ type: 'card', id: 'c1' }} />
}

/** The question after 23 minutes without input. */
export const IdleQuestion: Story = {
  decorators: [
    seeded([
      [
        ['timer', 'running', null],
        {
          ...ACTIVE,
          pendingIdle: {
            since: ACTIVE.startedAt,
            until: ACTIVE.startedAt + 23 * 60_000,
            minutes: 23,
            reason: 'idle'
          }
        }
      ]
    ])
  ],
  render: (): ReactElement => <IdleDialog />
}
/** Vault was closed while the timer ran. */
export const ClosedQuestion: Story = {
  decorators: [
    seeded([
      [
        ['timer', 'running', null],
        {
          ...ACTIVE,
          pendingIdle: {
            since: ACTIVE.startedAt,
            until: ACTIVE.startedAt + 95 * 60_000,
            minutes: 95,
            reason: 'closed'
          }
        }
      ]
    ])
  ],
  render: (): ReactElement => <IdleDialog />
}
