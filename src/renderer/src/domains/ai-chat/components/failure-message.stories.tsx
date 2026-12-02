import type { Meta, StoryObj } from '@storybook/react-vite'
import { FailureMessage } from './failure-message'

const meta = {
  title: 'Domains/AiChat/FailureMessage',
  component: FailureMessage,
  args: {
    failure: {
      text: 'Що в мене на тижні?',
      context: null,
      search: false,
      message: 'Сервіс тимчасово недоступний. Спробуйте ще раз.'
    }
  }
} satisfies Meta<typeof FailureMessage>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** The fix is in the settings: the message gets a link there. */
export const KeyProblem: Story = {
  args: {
    failure: {
      text: 'Привіт',
      context: null,
      search: false,
      message: 'Невірний ключ. Перевірте його в налаштуваннях.'
    }
  }
}
