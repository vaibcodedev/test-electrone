import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '../input'

const meta = {
  title: 'UI/Input',
  component: Input,
  args: { placeholder: 'Назва', className: 'w-72' }
} satisfies Meta<typeof Input>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const States: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-col gap-3">
      <Input {...args} />
      <Input {...args} defaultValue="Заповнене поле" />
      <Input {...args} defaultValue="Помилка" aria-invalid />
      <Input {...args} defaultValue="Недоступне" disabled />
      <Input {...args} defaultValue="Лише читання" readOnly />
    </div>
  )
}

export const Types: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-col gap-3">
      <Input {...args} type="number" placeholder="Число" min={0} max={10} />
      <Input {...args} type="password" defaultValue="secret" />
      <Input {...args} type="time" />
    </div>
  )
}
