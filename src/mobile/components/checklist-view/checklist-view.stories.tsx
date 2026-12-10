import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChecklistView } from './checklist-view'

const meta = {
  title: 'Mobile/ChecklistView',
  component: ChecklistView,
  args: {
    items: [
      { text: 'Прогнати тести', hint: '', section: 'Перед релізом', done: true },
      { text: 'Оновити гайд', hint: 'Розділ і FAQ', section: 'Перед релізом', done: false },
      { text: 'Підняти версію', hint: '', section: 'Реліз', done: false }
    ]
  }
} satisfies Meta<typeof ChecklistView>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
