import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { seeded } from '@/lib/storybook/seed'
import {
  PHONE_CONFLICT,
  PHONE_CONNECTED,
  PHONE_MANUAL,
  PHONE_NONE,
  PHONE_OFFLINE,
  PHONE_PARTIAL,
  PHONE_SANDBOX,
  PHONE_UPDATE,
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

/** Not set up: a Cloudflare account, a token from the pre-filled page, «Налаштувати». */
export const NotSetUp: Story = withStatus(PHONE_NONE)
/** A token is saved, nothing set up yet (the account choice was left): set up with it or forget it. */
export const SavedToken: Story = withStatus({
  ...PHONE_NONE,
  cloud: { ...PHONE_NONE.cloud, token: true }
})
/** Stopped half-way or forgotten: «Продовжити», «Скасувати й прибрати» or «Забути без видалення». */
export const HalfSetUp: Story = withStatus(PHONE_PARTIAL)
/** A dev checkout before npm run build: the phone app is not in the build. */
export const NotBuilt: Story = withStatus({
  ...PHONE_NONE,
  cloud: { ...PHONE_NONE.cloud, bundled: false }
})
export const Publishing: Story = withStatus(PHONE_CONNECTED)
/** A newer phone app shipped with Vault: «Оновити сховище». */
export const UpdateAvailable: Story = withStatus(PHONE_UPDATE)
/** Without a saved token «Оновити сховище» asks for one in place. */
export const UpdateWithoutToken: Story = withStatus({
  ...PHONE_UPDATE,
  cloud: { ...PHONE_UPDATE.cloud, token: false }
})
/** Set up by hand in an earlier beta: Vault offers to set up its own. */
export const SetUpByHand: Story = withStatus(PHONE_MANUAL)
export const Offline: Story = withStatus(PHONE_OFFLINE)
/** Another copy of Vault (installed or dev) publishes to the same address. */
export const OtherCopy: Story = withStatus(PHONE_CONFLICT)
export const InSandbox: Story = withStatus(PHONE_SANDBOX)
/** Disconnected offline: the cloud copy waits to be wiped. */
export const WipePending: Story = withStatus(PHONE_WIPE_PENDING)
