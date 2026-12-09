import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { TelegramStatus } from '@shared/domain/telegram'
import { seeded } from '@/lib/storybook/seed'
import {
  TELEGRAM_CONNECTED,
  TELEGRAM_ERROR,
  TELEGRAM_NONE,
  TELEGRAM_PAIRING,
  TELEGRAM_SANDBOX,
  TELEGRAM_UNPAIRED
} from '../../settings.fixtures'
import { TelegramSection } from './'

const meta = {
  title: 'Domains/Settings/TelegramSection',
  component: TelegramSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TelegramSection>

export default meta
type Story = StoryObj<typeof meta>

const withStatus = (status: TelegramStatus): Story => ({
  decorators: [seeded([[['telegram', 'status', null], status]])]
})

/** No token: three steps to @BotFather and the field. */
export const NoToken: Story = withStatus(TELEGRAM_NONE)
export const NotPaired: Story = withStatus(TELEGRAM_UNPAIRED)
/** The code waiting for «/start КОД», with its countdown. */
export const Pairing: Story = withStatus(TELEGRAM_PAIRING)
export const Connected: Story = withStatus(TELEGRAM_CONNECTED)
export const Failing: Story = withStatus(TELEGRAM_ERROR)
export const InSandbox: Story = withStatus(TELEGRAM_SANDBOX)
