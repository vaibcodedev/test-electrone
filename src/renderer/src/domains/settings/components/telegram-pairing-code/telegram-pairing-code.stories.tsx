import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TelegramPairingCode } from './'

const meta = {
  title: 'Domains/Settings/TelegramPairingCode',
  component: TelegramPairingCode,
  args: {
    code: '482913',
    leftMs: 9 * 60_000 + 41_000,
    botUsername: 'my_vault_bot',
    pending: false,
    onNewCode: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TelegramPairingCode>

export default meta
type Story = StoryObj<typeof meta>

/** The code with «Відкрити бота», «Скопіювати», «Новий код» and the time left. */
export const WithBot: Story = {}
/** The bot's name is unknown: no t.me link, «Надішліть боту…». */
export const WithoutName: Story = { args: { botUsername: null } }
export const LastSeconds: Story = { args: { leftMs: 7_000 } }
