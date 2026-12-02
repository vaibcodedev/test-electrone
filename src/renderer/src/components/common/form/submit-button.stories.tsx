import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SubmitButton } from './submit-button'

const meta = {
  title: 'Common/Form/SubmitButton',
  component: SubmitButton,
  args: { variant: 'lime', children: 'Створити' }
} satisfies Meta<typeof SubmitButton>

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {}
export const WithReason: Story = { args: { reason: 'Заповніть: Назва' } }
export const Pending: Story = { args: { pending: true } }
export const Group: Story = {
  render: (args): ReactElement => (
    <div className="flex gap-3">
      <SubmitButton {...args} reason="Виправте поля з помилками" />
      <SubmitButton {...args} reason="Змін немає">
        Зберегти
      </SubmitButton>
    </div>
  )
}
