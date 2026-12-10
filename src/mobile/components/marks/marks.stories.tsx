import type { Meta, StoryObj } from '@storybook/react-vite'
import { Marks } from './marks'

const meta = {
  title: 'Mobile/Marks',
  component: Marks,
  args: {
    marks: [
      { text: 'У роботі', tone: 'info' },
      { text: 'Документація', tone: 'outline' },
      { text: 'Фриланс', tone: 'soft', dot: '#7c8cf8' },
      { text: 'Прострочено', tone: 'destructive' }
    ]
  }
} satisfies Meta<typeof Marks>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
