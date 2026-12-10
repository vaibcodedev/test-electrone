import type { Meta, StoryObj } from '@storybook/react-vite'
import { HeroCard } from './hero-card'

const meta = {
  title: 'Mobile/HeroCard',
  component: HeroCard,
  args: {
    label: 'Залишок боргу',
    value: '8 830,00 грн',
    aside: 'Наступний платіж 25 грудня',
    caption: 'Відсотки й комісії з початку обліку: 330,00 грн',
    progress: {
      done: 526.5,
      total: 526.5,
      continuous: true,
      label: 'Цього місяця сплачено 2 000 грн з 526,50 грн'
    }
  }
} satisfies Meta<typeof HeroCard>

export default meta
type Story = StoryObj<typeof meta>

export const Debt: Story = {}

export const Warning: Story = {
  args: { note: 'Прострочено: платіж, 7 грудня', progress: undefined }
}
