import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RowArrow } from './row-arrow'

const meta = {
  title: 'Domains/Designs/RowArrow',
  component: RowArrow,
  args: { label: 'Назад', disabled: false, onClick: () => undefined, children: <ChevronLeft /> }
} satisfies Meta<typeof RowArrow>

export default meta
type Story = StoryObj<typeof meta>

export const Back: Story = {}
export const Forward: Story = { args: { label: 'Далі', children: <ChevronRight /> } }
export const Disabled: Story = { args: { disabled: true } }
