import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { MOODBOARD, MOODBOARD_EMPTY, MOODBOARD_LONG } from '../designs.fixtures'
import { MoodboardTile } from './moodboard-tile'

const meta = {
  title: 'Domains/Designs/MoodboardTile',
  component: MoodboardTile,
  args: { board: MOODBOARD },
  decorators: [
    // ★ comes from «Обране» (pins), not from the board's own field.
    seeded([[['pins', 'refs', 'favorite'], [{ type: 'moodboard', id: MOODBOARD.id }]]]),
    // Pictures of the data folder don't load here: every cell shows the board's tint.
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
