import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TELEGRAM_CONNECTED } from '../../settings.fixtures'
import { TelegramBotRow } from './'

const meta = {
  title: 'Domains/Settings/TelegramBotRow',
  component: TelegramBotRow,
  args: { status: TELEGRAM_CONNECTED },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TelegramBotRow>

export default meta
type Story = StoryObj<typeof meta>

/** «Бот @my_vault_bot» with «Замінити» and «Видалити». */
export const Saved: Story = {}
export const WithoutName: Story = { args: { status: { ...TELEGRAM_CONNECTED, botUsername: null } } }
