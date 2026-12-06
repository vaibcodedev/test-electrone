import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { ACTIVE } from '@/components/common/record/time-section/time-section.fixtures'
import { TimerButton } from './timer-button'

const running = seeded([[['timer', 'running', null], ACTIVE]])

/** ▶ «Таймер» / ■ with the time on a record. */
const meta = {
  title: 'Common/Record/Timer/TimerButton',
  component: TimerButton,
  args: { target: { type: 'card', id: 'c1' } }
} satisfies Meta<typeof TimerButton>

export default meta
type Story = StoryObj<typeof meta>

export const NothingRunning: Story = {}
/** Another record's timer is running: this ▶ would switch it. */
export const OtherRunning: Story = { decorators: [running] }
/** ■ with the time: this record's timer. */
export const RunningHere: Story = {
  args: { target: { type: 'project', id: ACTIVE.entityId } },
  decorators: [running]
}
