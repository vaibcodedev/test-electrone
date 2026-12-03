import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { MOODBOARDS } from '../designs.fixtures'
import { MoodboardGrid } from './moodboard-grid'

const meta = {
  title: 'Domains/Designs/MoodboardGrid',
  component: MoodboardGrid,
  args: { search: '', onReset: () => undefined, onOpen: () => undefined }
} satisfies Meta<typeof MoodboardGrid>

export default meta
type Story = StoryObj<typeof meta>

export const WithBoards: Story = {
  decorators: [
    seeded([
      [['moodboards', 'list', 'infinite', {}, 100], { pages: [MOODBOARDS], pageParams: [0] }]
    ])
  ]
}
export const Empty: Story = {}
