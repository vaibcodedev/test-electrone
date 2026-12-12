import type { Meta, StoryObj } from '@storybook/react-vite'
import { FigureTiles } from './figure-tiles'

const meta = {
  title: 'Mobile/FigureTiles',
  component: FigureTiles,
  args: {
    tone: 'summary',
    items: [
      { label: 'Я винен', value: '8 830 грн · 300 USD' },
      { label: 'Мені винні', value: '1 500 грн' },
      { label: 'Цього місяця', value: '526,50 грн' },
      { label: 'Прострочено', value: '300 USD', hint: 'Позика від друга · 7 грудня', warn: true }
    ]
  }
} satisfies Meta<typeof FigureTiles>

export default meta
type Story = StoryObj<typeof meta>

export const Summary: Story = {}

/** Totals with entries made on the phone that Vault hasn't sent back yet. */
export const FromPhone: Story = {
  args: {
    items: [
      { label: 'Дохід · Грудень 2026', value: '31 200 грн' },
      { label: 'Витрати', value: '690 грн · 12 USD', hint: 'Разом із 1 записом з телефона' },
      { label: 'Прибуток', value: '30 510 грн · −12 USD', hint: 'Разом із 1 записом з телефона' }
    ]
  }
}

export const InARecord: Story = { args: { tone: 'record', label: 'Грудень 2026' } }

export const OnACard: Story = {
  args: {
    tone: 'card',
    items: [
      { label: 'Залишок', value: '8 830 грн' },
      { label: 'Платіж', value: 'сплачено' }
    ]
  }
}
