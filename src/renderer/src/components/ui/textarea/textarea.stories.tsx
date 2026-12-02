import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea } from '../textarea'

const meta = {
  title: 'UI/Textarea',
  component: Textarea,
  args: { placeholder: 'Нотатка', className: 'w-80' }
} satisfies Meta<typeof Textarea>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const States: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-col gap-3">
      <Textarea {...args} />
      <Textarea {...args} defaultValue="Заповнене поле" />
      <Textarea {...args} defaultValue="Помилка" aria-invalid />
      <Textarea {...args} defaultValue="Недоступне" disabled />
    </div>
  )
}
