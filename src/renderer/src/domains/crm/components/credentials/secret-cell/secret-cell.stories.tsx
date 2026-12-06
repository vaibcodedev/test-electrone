import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SecretCell } from './secret-cell'

/** A hidden secret of an access card: shown and copied on demand. */
const meta = {
  title: 'Domains/Crm/Credentials/SecretCell',
  component: SecretCell,
  args: { label: 'Пароль', secret: { id: 'k1', field: 'secret' } },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SecretCell>

export default meta
type Story = StoryObj<typeof meta>

export const Secret: Story = {}
export const Multiline: Story = {
  args: { label: 'Резервні коди', secret: { id: 'k1', field: 'backupCodes' }, multiline: true }
}
