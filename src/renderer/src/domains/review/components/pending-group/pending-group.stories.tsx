import type { Meta, StoryObj } from '@storybook/react-vite'
import { PendingGroup } from './'

const items = Array.from({ length: 10 }, (_, i) => ({
  type: 'card' as const,
  id: `c${i}`,
  title: `Відгук ${i + 1}`
}))

const meta = {
  title: 'Domains/Review/PendingGroup',
  component: PendingGroup,
  args: { group: { title: 'Відгуки без відповіді', items } }
} satisfies Meta<typeof PendingGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Folded: Story = {}
export const Short: Story = {
  args: { group: { title: 'Прострочені завдання', items: items.slice(0, 2) } }
}
