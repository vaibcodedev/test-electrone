import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TELEGRAM_PAIRING, TELEGRAM_UNPAIRED } from '../../settings.fixtures'
import { TelegramPairing } from './'

const meta = {
  title: 'Domains/Settings/TelegramPairing',
  component: TelegramPairing,
  args: { status: TELEGRAM_PAIRING },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TelegramPairing>

export default meta
type Story = StoryObj<typeof meta>

/** A code with «Відкрити бота», «Скопіювати», «Новий код» and the time left. */
export const WithCode: Story = {}
/** No code asked yet. */
export const NoCode: Story = { args: { status: TELEGRAM_UNPAIRED } }
