import type { Meta, StoryObj } from '@storybook/react-vite'
import { Steps } from './steps'

const meta = {
  title: 'Domains/Guide/Blocks/Steps',
  component: Steps,
  args: {
    items: [
      'Відкрийте «Налаштування» в меню.',
      'Оберіть папку для резервних копій.',
      'Натисніть «Створити копію зараз» і дочекайтесь повідомлення.'
    ]
  }
} satisfies Meta<typeof Steps>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Single: Story = { args: { items: ['Єдиний крок.'] } }
