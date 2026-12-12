import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Skeleton } from '../skeleton'

const meta = { title: 'UI/Skeleton', component: Skeleton } satisfies Meta<typeof Skeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Row: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-3">
      <Skeleton className="size-10 rounded-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  )
}

/** `inline`: a bar inside a line of text keeps the line as tall as the text will be. */
export const Inline: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-2">
      <h2 className="font-display text-title">
        <Skeleton inline className="h-7 w-56 rounded-2xl" />
      </h2>
      <p className="text-body text-muted-foreground">
        <Skeleton inline className="h-3.5 w-80 rounded-full" />
      </p>
    </div>
  )
}
