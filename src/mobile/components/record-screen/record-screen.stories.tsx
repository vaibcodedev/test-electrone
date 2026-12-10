import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordScreen } from './record-screen'

const meta = {
  title: 'Mobile/RecordScreen',
  component: RecordScreen,
  args: {
    section: 'notes',
    entry: {
      key: '1',
      title: 'Ідея для лендингу',
      hint: '',
      tags: ['робота'],
      search: '',
      blocks: [{ type: 'markdown', text: 'Перший екран — **один** заклик.' }]
    }
  }
} satisfies Meta<typeof RecordScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
