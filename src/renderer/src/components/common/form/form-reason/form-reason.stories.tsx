import type { Meta, StoryObj } from '@storybook/react-vite'
import { FormReason } from './'

const meta = {
  title: 'Common/Form/FormReason',
  component: FormReason,
  args: { id: 'reason', reason: 'Заповніть: Назва' }
} satisfies Meta<typeof FormReason>

export default meta
type Story = StoryObj<typeof meta>

export const Required: Story = {}
export const NoChanges: Story = { args: { reason: 'Нічого не змінено' } }
export const Empty: Story = { args: { reason: undefined } }
