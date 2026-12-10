import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox, SearchX } from 'lucide-react'
import { EmptyView } from './empty-view'

const meta = {
  title: 'Mobile/EmptyView',
  component: EmptyView,
  args: {
    icon: Inbox,
    title: 'Записів поки немає',
    hint: 'Додайте їх у Vault на комп’ютері — тут вони з’являться після оновлення.'
  }
} satisfies Meta<typeof EmptyView>

export default meta
type Story = StoryObj<typeof meta>

export const EmptySection: Story = {}

export const NothingFound: Story = {
  args: { icon: SearchX, title: 'Нічого не знайдено', hint: 'За запитом «xyz» нічого немає.' }
}
