import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StartBar } from './start-bar'
import { RUNNING } from '../crm-work.fixtures'

const meta = {
  title: 'Domains/Crm/Time/StartBar',
  component: StartBar,
  args: { projectId: 'p1', recent: ['Верстка каталогу', 'Дзвінок із клієнтом'] },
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
/** Another project's timer is running: starting here will switch it. */
export const OtherRunning: Story = { args: { otherRunning: { ...RUNNING, projectId: 'p9' } } }
