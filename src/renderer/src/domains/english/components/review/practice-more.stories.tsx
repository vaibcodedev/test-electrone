import type { Meta, StoryObj } from '@storybook/react-vite'
import { PracticeMore } from './practice-more'

const meta = {
  title: 'Domains/English/PracticeMore',
  component: PracticeMore,
  args: {
    onStart: () => undefined,
    onMoreNew: () => undefined,
    newCount: 21,
    onExit: () => undefined
  }
} satisfies Meta<typeof PracticeMore>

export default meta
type Story = StoryObj<typeof meta>

export const WithNewWords: Story = {}
export const NoNewWords: Story = { args: { newCount: 0 } }
