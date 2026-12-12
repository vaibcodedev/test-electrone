import type { Meta, StoryObj } from '@storybook/react-vite'
import { BoardHeaderStub } from './board-header-stub'

const meta = {
  title: 'Common/Feedback/BoardHeaderStub',
  component: BoardHeaderStub
} satisfies Meta<typeof BoardHeaderStub>

export default meta
type Story = StoryObj<typeof meta>

/** A board's header while it loads: two lines kept for the name, the controls on the right. */
export const Default: Story = {}
