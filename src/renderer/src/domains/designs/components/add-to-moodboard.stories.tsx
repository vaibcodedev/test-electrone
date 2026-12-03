import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { MOODBOARDS } from './designs.fixtures'
import { AddToMoodboard } from './add-to-moodboard'

const meta = {
  title: 'Domains/Designs/AddToMoodboard',
  component: AddToMoodboard,
  args: { designId: 'd1' },
  decorators: [
    (Story): ReactElement => (
      <div className="h-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof AddToMoodboard>

export default meta
type Story = StoryObj<typeof meta>

/** Click the button: boards that already hold the design carry a tick. */
export const WithBoards: Story = {
  decorators: [
    seeded([
      [
        ['moodboards', 'list', { designId: 'd1' }],
        MOODBOARDS.map((b, i) => ({ ...b, contains: i === 0 }))
      ]
    ])
  ]
}
export const NoBoards: Story = {}
