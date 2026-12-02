import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { QuickActions } from './quick-actions'
import { CREDENTIALS } from '../crm-work.fixtures'

const meta = {
  title: 'Domains/Crm/Credentials/QuickActions',
  component: QuickActions,
  args: { item: CREDENTIALS[1] },
  decorators: [
    (Story): ReactElement => (
      <div className="flex flex-wrap gap-2">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof QuickActions>

export default meta
type Story = StoryObj<typeof meta>

export const Server: Story = {}
export const Account: Story = { args: { item: CREDENTIALS[0] } }
export const Database: Story = { args: { item: CREDENTIALS[2] } }
