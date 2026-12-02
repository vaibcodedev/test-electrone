import type { Meta, StoryObj } from '@storybook/react-vite'
import { MoreMoodboardsTile } from './more-moodboards-tile'

const meta = {
  title: 'Domains/Designs/MoreMoodboardsTile',
  component: MoreMoodboardsTile,
  args: { count: 8, onClick: () => undefined }
} satisfies Meta<typeof MoreMoodboardsTile>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Many: Story = { args: { count: 128 } }
