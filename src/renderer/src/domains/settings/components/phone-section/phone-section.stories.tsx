import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { seeded } from '@/lib/storybook/seed'
import {
  PHONE_CONFLICT,
  PHONE_CONNECTED,
  PHONE_NONE,
  PHONE_OFFLINE,
  PHONE_SANDBOX,
  PHONE_WIPE_PENDING
} from '../../settings.fixtures'
import { PhoneSection } from './'

const meta = {
  title: 'Domains/Settings/PhoneSection',
  component: PhoneSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PhoneSection>

export default meta
type Story = StoryObj<typeof meta>

const withStatus = (status: PhoneStatus): Story => ({
  decorators: [seeded([[['phone', 'status', null], status]])]
})

/** Not set up: the command to run once and the field for its code. */
export const NotSetUp: Story = withStatus(PHONE_NONE)
export const Publishing: Story = withStatus(PHONE_CONNECTED)
export const Offline: Story = withStatus(PHONE_OFFLINE)
/** Another copy of Vault (installed or dev) publishes to the same address. */
export const OtherCopy: Story = withStatus(PHONE_CONFLICT)
export const InSandbox: Story = withStatus(PHONE_SANDBOX)
/** Disconnected offline: the cloud copy waits to be wiped. */
export const WipePending: Story = withStatus(PHONE_WIPE_PENDING)
