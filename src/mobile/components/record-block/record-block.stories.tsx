import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordBlock } from './record-block'

const meta = {
  title: 'Mobile/RecordBlock',
  component: RecordBlock,
  args: {
    block: {
      type: 'facts',
      rows: [
        { label: 'Пошта', value: 'anna@example.com', href: 'mailto:anna@example.com' },
        { label: 'Країна', value: 'Україна' }
      ]
    }
  }
} satisfies Meta<typeof RecordBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Facts: Story = {}

export const Code: Story = {
  args: { block: { type: 'code', label: 'Встановлення', text: 'npm install motion', lang: 'bash' } }
}

export const Checklist: Story = {
  args: {
    block: {
      type: 'checklist',
      items: [
        { text: 'Прогнати тести', hint: '', section: 'Перед релізом', done: true },
        { text: 'Оновити гайд', hint: 'Розділ і FAQ', section: 'Перед релізом', done: false }
      ]
    }
  }
}

export const Text: Story = {
  args: { block: { type: 'text', label: 'Текст', text: 'Добрий день!\nДякую за звернення.' } }
}

export const Hero: Story = {
  args: {
    block: {
      type: 'hero',
      label: 'Прибуток',
      value: '35 380,00 грн',
      caption: 'Дохід 54 800 грн · витрати 19 420 грн'
    }
  }
}
