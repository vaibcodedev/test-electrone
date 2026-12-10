import type { Meta, StoryObj } from '@storybook/react-vite'
import { EntryList } from './entry-list'

const meta = {
  title: 'Mobile/EntryList',
  component: EntryList,
  args: {
    rows: [
      { type: 'header', id: 'h', title: 'Нотатки · 2' },
      ...['Ідея для лендингу', 'Список покупок'].map((title) => ({
        type: 'entry' as const,
        id: title,
        section: 'notes' as const,
        entry: { key: title, title, hint: 'Робота', tags: [], search: title, blocks: [] }
      }))
    ]
  }
} satisfies Meta<typeof EntryList>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
