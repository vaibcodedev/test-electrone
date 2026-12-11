import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ValueCell } from './value-cell'

/** One row of an access's fields: label, value, actions. */
const meta = {
  title: 'Domains/Crm/Credentials/ValueCell',
  component: ValueCell,
  args: { label: 'Файл ключа', value: '~/.ssh/demo_ed25519' },
  decorators: [
    (Story): ReactElement => (
      <dl className="@container/fields flex w-96 flex-col rounded-xl bg-card p-1">
        <Story />
      </dl>
    )
  ]
} satisfies Meta<typeof ValueCell>

export default meta
type Story = StoryObj<typeof meta>

export const Frame: Story = {}
/** A long value ends with «…», the whole of it on hover. */
export const Long: Story = {
  args: {
    value: '~/.ssh/a-very-long-key-file-name-for-the-production-server_ed25519',
    full: '~/.ssh/a-very-long-key-file-name-for-the-production-server_ed25519'
  }
}
