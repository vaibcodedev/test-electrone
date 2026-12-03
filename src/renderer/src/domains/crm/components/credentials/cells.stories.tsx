import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PlainCell } from './plain-cell'
import { SecretCell } from './secret-cell'
import { TotpCell } from './totp-cell'
import { ValueCell } from './value-cell'
import { seeded } from '@/lib/storybook/seed'

/** The cells of an access card: plain value, hidden secret, 2FA code, and the bare frame. */
const meta = {
  title: 'Domains/Crm/Credentials/Cells',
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
export const PlainLong: Story = {
  args: { label: 'Посилання', value: 'https://very-long-address.example.com/admin/settings/keys' }
}
export const Secret: Story = {
  render: (): ReactElement => <SecretCell label="Пароль" secret={{ id: 'k1', field: 'secret' }} />
}
export const SecretMultiline: Story = {
  render: (): ReactElement => (
    <SecretCell label="Резервні коди" secret={{ id: 'k1', field: 'backupCodes' }} multiline />
  )
}
export const Totp: Story = {
  decorators: [
    seeded([
      [
        ['credentials', 'totp', 'k1'],
        { code: '123456', expiresAt: Date.now() + 18_000, period: 30 }
      ]
    ])
  ],
  render: (): ReactElement => <TotpCell id="k1" />
}
export const Frame: Story = {
  render: (): ReactElement => <ValueCell label="Файл ключа" value="~/.ssh/demo_ed25519" />
}
