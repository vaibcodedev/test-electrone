import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewMoodboardButton } from './new-moodboard-button'

const meta = {
  title: 'Domains/Designs/NewMoodboardButton',
  component: NewMoodboardButton,
  args: { create: () => undefined, pending: false },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NewMoodboardButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Pending: Story = { args: { pending: true } }
