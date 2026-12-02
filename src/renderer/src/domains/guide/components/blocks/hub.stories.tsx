import type { Meta, StoryObj } from '@storybook/react-vite'
import { Hub } from './hub'

const meta = {
  title: 'Domains/Guide/Blocks/Hub',
  component: Hub,
  args: {
    intro: 'Група розділів для роботи з клієнтами.',
    screens: [
      ['Клієнти', 'Картки клієнтів і їхні проєкти.'],
      ['Платежі', 'Очікувані й отримані оплати.']
    ],
    steps: ['Додайте клієнта.', 'Створіть для нього проєкт.'],
    tips: ['Оплата за замовчуванням підставляється в нові проєкти.']
  }
} satisfies Meta<typeof Hub>

export default meta
type Story = StoryObj<typeof meta>

export const Full: Story = {}
export const Minimal: Story = { args: { intro: undefined, tips: undefined } }
