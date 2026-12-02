import type { Meta, StoryObj } from '@storybook/react-vite'
import { Screens } from './screens'

const meta = {
  title: 'Domains/Guide/Blocks/Screens',
  component: Screens,
  args: {
    items: [
      ['Список', 'Усі записи з пошуком і фільтрами.'],
      ['Картка', 'Відкривається праворуч і не закриває список.'],
      ['Кошик', 'Видалене лежить тут, поки його не відновлять.']
    ]
  }
} satisfies Meta<typeof Screens>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
