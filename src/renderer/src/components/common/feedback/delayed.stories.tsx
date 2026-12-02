import type { Meta, StoryObj } from '@storybook/react-vite'
import { Spinner } from '@/components/ui/spinner'
import { Delayed } from './delayed'

const meta = {
  title: 'Common/Feedback/Delayed',
  component: Delayed,
  args: {
    delay: 1500,
    children: (
      <span className="flex items-center gap-2 text-body">
        <Spinner /> Зʼявилось через 1,5 с
      </span>
    )
  }
} satisfies Meta<typeof Delayed>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing for the first `delay` ms (no one-frame flash), then the children. Reload the story to replay. */
export const AfterDelay: Story = {}

export const NoDelay: Story = { args: { delay: 0 } }
