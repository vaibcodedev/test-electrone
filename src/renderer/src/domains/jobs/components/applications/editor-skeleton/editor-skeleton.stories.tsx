import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EditorSkeleton } from './editor-skeleton'

/** The loading skeleton of the vacancy editor. */
const meta = {
  title: 'Domains/Jobs/Applications/EditorSkeleton',
  component: EditorSkeleton,
  decorators: [
    (Story): ReactElement => (
      <div className="h-[420px] w-[560px] overflow-hidden rounded-2xl bg-card">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EditorSkeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Skeleton: Story = {}
