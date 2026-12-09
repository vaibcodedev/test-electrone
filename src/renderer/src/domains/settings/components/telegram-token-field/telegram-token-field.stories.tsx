import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TelegramTokenField } from './'

const meta = {
  title: 'Domains/Settings/TelegramTokenField',
  component: TelegramTokenField,
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TelegramTokenField>

export default meta
type Story = StoryObj<typeof meta>

/** The first token: steps, the password field with «Показати», «Зберегти». */
export const First: Story = {}
/** Replacing a saved token: «Скасувати» closes the field. */
export const Replacing: Story = { args: { onCancel: () => undefined } }
