import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TotpCell } from './totp-cell'
import { seeded } from '@/lib/storybook/seed'

/** The 2FA code of an access card (counted by main, only the code is shown). */
const meta = {
  title: 'Domains/Crm/Credentials/TotpCell',
  component: TotpCell,
  args: { id: 'k1' },
  decorators: [
    seeded([
      [
        ['credentials', 'totp', 'k1'],
        { code: '123456', expiresAt: Date.now() + 18_000, period: 30 }
      ]
    ]),
    (Story): ReactElement => (
      <dl className="@container/fields flex w-96 flex-col rounded-xl bg-card p-1">
        <Story />
      </dl>
    )
  ]
} satisfies Meta<typeof TotpCell>

export default meta
type Story = StoryObj<typeof meta>

export const Totp: Story = {}
