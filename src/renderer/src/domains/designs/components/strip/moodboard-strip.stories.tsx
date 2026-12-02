import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MOODBOARDS } from '../designs.fixtures'
import { MoodboardStrip } from './moodboard-strip'

const meta = {
  title: 'Domains/Designs/MoodboardStrip',
  component: MoodboardStrip,
  args: { galleryEmpty: false }
} satisfies Meta<typeof MoodboardStrip>

export default meta
type Story = StoryObj<typeof meta>

export const WithBoards: Story = {
  decorators: [
    withSeed([
      [['moodboards', 'list', { limit: 12 }], MOODBOARDS],
      [['moodboards', 'count', null], MOODBOARDS.length]
    ])
  ]
}
export const ManyBoards: Story = {
  decorators: [
    withSeed([
      [
        ['moodboards', 'list', { limit: 12 }],
        Array.from({ length: 12 }, (_, i) => ({ ...MOODBOARDS[i % 3], id: `m${i}` }))
      ],
      [['moodboards', 'count', null], 30]
    ])
  ]
}
export const NoBoards: Story = {
  decorators: [
    withSeed([
      [['moodboards', 'list', { limit: 12 }], []],
      [['moodboards', 'count', null], 0]
    ])
  ]
}
/** Neither boards nor designs: the row hides, the gallery's own empty state speaks. */
export const HiddenWhenEverythingIsEmpty: Story = {
  args: { galleryEmpty: true },
  decorators: NoBoards.decorators
}
