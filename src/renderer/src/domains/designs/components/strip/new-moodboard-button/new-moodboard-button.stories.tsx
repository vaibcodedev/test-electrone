import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewMoodboardButton } from './'

const meta = {
  title: 'Domains/Designs/NewMoodboardButton',
  component: NewMoodboardButton,
  args: {
    create: () => Promise.resolve({ id: 'x' }),
    pending: false,
    open: () => undefined
  },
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

/** Pressed, a name field opens under the button: Enter creates the board and opens it. */
export const Default: Story = {}
export const Pending: Story = { args: { pending: true } }
