import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StartBar } from './start-bar'
import { ACTIVE } from '../time-section.fixtures'

const meta = {
  title: 'Common/Record/Time/StartBar',
  component: StartBar,
  args: {
    target: { type: 'project', id: 'p1' },
    recent: ['Верстка каталогу', 'Дзвінок із клієнтом']
  },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-2xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StartBar>

export default meta
type Story = StoryObj<typeof meta>

export const WithRecent: Story = {}
export const NoRecent: Story = { args: { recent: [] } }
/** Another record's timer is running: starting here will switch it. */
export const OtherRunning: Story = { args: { otherRunning: { ...ACTIVE, entityId: 'p9' } } }
