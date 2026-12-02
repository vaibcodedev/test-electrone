import type { Meta, StoryObj } from '@storybook/react-vite'
import { Total } from './total'

const meta = {
  title: 'Domains/English/Total',
  component: Total,
  args: { label: 'У словнику', value: 214, hint: 'Усі слова, фрази та правила.' }
} satisfies Meta<typeof Total>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Large: Story = { args: { value: 12_480 } }
