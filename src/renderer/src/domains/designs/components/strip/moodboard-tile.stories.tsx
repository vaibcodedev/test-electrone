import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MOODBOARD, MOODBOARD_EMPTY, MOODBOARD_LONG } from '../designs.fixtures'
import { MoodboardTile } from './moodboard-tile'

const meta = {
  title: 'Domains/Designs/MoodboardTile',
  component: MoodboardTile,
  args: { board: MOODBOARD },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MoodboardTile>

export default meta
type Story = StoryObj<typeof meta>

export const Favorite: Story = {}
export const Empty: Story = { args: { board: MOODBOARD_EMPTY } }
export const LongTitle: Story = { args: { board: MOODBOARD_LONG } }
export const GridLayout: Story = { args: { layout: 'grid' } }
