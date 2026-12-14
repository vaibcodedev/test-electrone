import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from '@/components/ui/skeleton'
import { SkeletonReveal } from './'

const meta = {
  title: 'Common/Feedback/SkeletonReveal',
  component: SkeletonReveal,
  args: {
    className: 'flex w-80 flex-col gap-2 rounded-2xl bg-surface p-4',
    children: (
      <>
        <Skeleton className="h-4 w-3/5 rounded-full" />
        <Skeleton className="h-3 w-2/5 rounded-full" />
      </>
    )
  }
} satisfies Meta<typeof SkeletonReveal>

export default meta
type Story = StoryObj<typeof meta>

/** Unseen for 150 ms (its place is kept), then a short fade. Reload the story to replay. */
export const AfterDelay: Story = {}

/** Slower, to watch the wait: the box below doesn't move when the stub shows. */
export const LongDelay: Story = {
  args: { delay: 1500 },
  render: (args): ReactElement => (
    <div className="flex flex-col gap-2">
      <SkeletonReveal {...args} />
      <p className="text-body text-muted-foreground">Цей рядок не зсувається.</p>
    </div>
  )
}

/** No delay: shown at once, as when it takes over from a skeleton on screen. */
export const AtOnce: Story = { args: { delay: 0 } }
