import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { MOODBOARDS } from '../designs.fixtures'
import { MoodboardSearch } from './moodboard-search'

const meta = {
  title: 'Domains/Designs/MoodboardSearch',
  component: MoodboardSearch,
  args: { onOpen: () => undefined },
  decorators: [
    withSeed([
      [['moodboards', 'list', 'infinite', {}, 100], { pages: [MOODBOARDS], pageParams: [0] }]
    ]),
    (Story): ReactElement => (
      <div className="flex w-200 flex-col gap-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MoodboardSearch>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
