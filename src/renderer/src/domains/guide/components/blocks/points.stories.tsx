import type { Meta, StoryObj } from '@storybook/react-vite'
import { Points } from './points'

const meta = {
  title: 'Domains/Guide/Blocks/Points',
  component: Points,
  args: {
    items: [
      'Записи відкриваються для перегляду, «Редагувати» вмикає правку.',
      'Мітки працюють у всіх розділах.',
      'Видалене потрапляє в кошик на 30 днів.'
    ]
  }
} satisfies Meta<typeof Points>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
