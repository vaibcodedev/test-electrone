import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SNAPSHOT } from '../../review.fixtures'
import { DoneCard } from './'

const meta = {
  title: 'Domains/Review/DoneCard',
  component: DoneCard,
  args: { done: SNAPSHOT.done, className: 'col-span-3' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DoneCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { done: [] } }
