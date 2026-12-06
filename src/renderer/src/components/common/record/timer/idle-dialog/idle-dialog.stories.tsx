import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { ACTIVE } from '@/components/common/record/time-section/time-section.fixtures'
import { IdleDialog } from './idle-dialog'

const pending = (minutes: number, reason: 'idle' | 'closed'): ReturnType<typeof seeded> =>
  seeded([
    [
      ['timer', 'running', null],
      {
        ...ACTIVE,
        pendingIdle: {
          since: ACTIVE.startedAt,
          until: ACTIVE.startedAt + minutes * 60_000,
          minutes,
          reason
        }
      }
    ]
  ])

/** The «Вас не було» question of a running timer. */
const meta = {
  title: 'Common/Record/Timer/IdleDialog',
  component: IdleDialog
} satisfies Meta<typeof IdleDialog>

export default meta
type Story = StoryObj<typeof meta>

/** After 23 minutes without input. */
export const IdleQuestion: Story = { decorators: [pending(23, 'idle')] }
/** Vault was closed while the timer ran. */
export const ClosedQuestion: Story = { decorators: [pending(95, 'closed')] }
