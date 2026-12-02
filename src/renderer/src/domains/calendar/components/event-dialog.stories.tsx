import type { Meta, StoryObj } from '@storybook/react-vite'
import { EVENT } from './calendar.fixtures'
import { EventDialog } from './event-dialog'

const meta = {
  title: 'Domains/Calendar/EventDialog',
  component: EventDialog,
  args: { open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof EventDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Create: Story = { args: { date: new Date() } }
export const Edit: Story = { args: { event: EVENT } }
export const EditLongText: Story = {
  args: {
    event: {
      ...EVENT,
      title: 'Дуже довга назва події '.repeat(6),
      description: 'Опис. '.repeat(120)
    }
  }
}
