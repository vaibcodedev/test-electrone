import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewLinkInput } from './new-link-input'

const meta = {
  title: 'Domains/Bookmarks/NewLinkInput',
  component: NewLinkInput,
  args: { onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NewLinkInput>

export default meta
type Story = StoryObj<typeof meta>

/** A link, pasted or typed, is saved by Enter or «+». Not a link — the field says why. */
export const Default: Story = {}
