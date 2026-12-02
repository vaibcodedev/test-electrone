import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Meter } from './meter'

const meta = {
  title: 'Domains/Crm/Meter',
  component: Meter,
  args: { value: 42, max: 120, label: 'Витрачено 42 з 120 год' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Meter>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { value: 0, label: 'Ще не починали' } }
export const Over: Story = { args: { value: 150, label: 'Бюджет перевищено' } }
export const NoBudget: Story = { args: { max: 0, value: 10, label: 'Без бюджету' } }
