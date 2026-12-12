import type { Meta, StoryObj } from '@storybook/react-vite'
import { SkeletonBlocks } from './skeleton-blocks'

const meta = {
  title: 'Common/Feedback/SkeletonBlocks',
  component: SkeletonBlocks,
  args: {
    rows: [
      [1, 1, 1, 1].map(() => ({ span: 1, height: 112 })),
      [
        { span: 7, height: 220 },
        { span: 5, height: 160, then: [48] }
      ]
    ]
  }
} satisfies Meta<typeof SkeletonBlocks>

export default meta
type Story = StoryObj<typeof meta>

/** A row of tiles, then a wide card beside a narrow one with a second card under it. */
export const Overview: Story = {}

/** A record page's body: sections with their own room above (`space`). */
export const RecordBody: Story = {
  args: {
    rows: [
      [{ span: 1, height: 80 }],
      [{ span: 1, height: 118, space: 24 }],
      [{ span: 1, height: 22, space: 32 }]
    ]
  }
}
