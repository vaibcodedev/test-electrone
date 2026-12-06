import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlainCell } from './plain-cell'

/** A plain value of an access card: host, login, link. */
const meta = {
  title: 'Domains/Crm/Credentials/PlainCell',
  component: PlainCell,
  args: { label: 'Хост', value: '203.0.113.10' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PlainCell>

export default meta
type Story = StoryObj<typeof meta>

export const Plain: Story = {}
export const Long: Story = {
  args: { label: 'Посилання', value: 'https://very-long-address.example.com/admin/settings/keys' }
}
