import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tip } from './tip'

const meta = {
  title: 'Domains/Guide/Blocks/Tip',
  component: Tip,
  args: { children: 'Натисніть N на будь-якій сторінці, щоб одразу створити запис.' }
} satisfies Meta<typeof Tip>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Long: Story = {
  args: { children: 'Дуже довга порада, що займає кілька рядків. '.repeat(6) }
}
