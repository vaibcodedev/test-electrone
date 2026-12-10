import type { Meta, StoryObj } from '@storybook/react-vite'
import { FactList } from './fact-list'

const meta = {
  title: 'Mobile/FactList',
  component: FactList,
  args: {
    rows: [
      { label: 'Категорія', value: 'Технічні' },
      { label: 'Тема', value: 'JS' },
      { label: 'Сайт', value: 'https://stone.example', href: 'https://stone.example' },
      { label: 'Статус', value: 'У роботі', tone: 'info' }
    ]
  }
} satisfies Meta<typeof FactList>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const WithLabel: Story = { args: { label: 'Контакти' } }
