import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ValueCell } from './value-cell'

/** The bare frame of an access-card cell: label, value, copy. */
const meta = {
  title: 'Domains/Crm/Credentials/ValueCell',
  component: ValueCell,
  args: { label: 'Файл ключа', value: '~/.ssh/demo_ed25519' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ValueCell>

export default meta
type Story = StoryObj<typeof meta>

export const Frame: Story = {}
