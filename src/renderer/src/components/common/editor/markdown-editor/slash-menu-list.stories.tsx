import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SlashMenuList } from './slash-menu-list'

const meta = {
  title: 'Common/Editor/SlashMenuList',
  component: SlashMenuList,
  args: {
    query: '',
    onRun: () => undefined,
    keysRef: { current: null },
    onActive: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72 rounded-2xl border bg-popover">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SlashMenuList>

export default meta
type Story = StoryObj<typeof meta>

export const AllBlocks: Story = {}
export const Filtered: Story = { args: { query: 'сп' } }
export const English: Story = { args: { query: 'todo' } }
