import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ACTIVITY } from '../../dashboard.fixtures'
import { Activity } from './'

const meta = {
  title: 'Domains/Dashboard/Activity',
  component: Activity,
  args: { data: ACTIVITY, className: 'col-span-4' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Activity>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** Nothing closed for two weeks: said in words, not with identical stub bars. */
export const Empty: Story = { args: { data: ACTIVITY.map((d) => ({ ...d, count: 0 })) } }
