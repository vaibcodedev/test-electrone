import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RowLink } from './row-link'

const meta = {
  title: 'Domains/Dashboard/RowLink',
  component: RowLink,
  args: { to: '/ideas', children: 'Записати ідею про темну тему' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RowLink>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
