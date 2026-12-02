import type { Meta, StoryObj } from '@storybook/react-vite'
import { T0 } from '@/lib/storybook/seed-queries'
import { QuestionMessage } from './question-message'

const meta = {
  title: 'Domains/AiChat/QuestionMessage',
  component: QuestionMessage,
  args: { text: 'Що в мене на цьому тижні по клієнтах?', context: null, search: false, at: T0 }
} satisfies Meta<typeof QuestionMessage>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithSearch: Story = { args: { search: true } }
export const WithContext: Story = { args: { context: { type: 'note', id: 'n1' }, search: true } }
export const Long: Story = { args: { text: 'Дуже довге запитання. '.repeat(40) } }
