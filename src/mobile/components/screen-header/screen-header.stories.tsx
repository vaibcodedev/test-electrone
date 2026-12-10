import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScreenHeader } from './screen-header'

const meta = {
  title: 'Mobile/ScreenHeader',
  component: ScreenHeader,
  args: { title: 'Борги', count: 4, countForms: ['запис', 'записи', 'записів'] }
} satisfies Meta<typeof ScreenHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Section: Story = {}

export const Record: Story = {
  args: {
    title: 'Кредитка',
    count: undefined,
    record: true,
    marks: [
      { text: 'Я винен', tone: 'soft' },
      { text: 'Кредитка', tone: 'outline' }
    ]
  }
}
