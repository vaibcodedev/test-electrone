import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SuggestionsNotice } from './'

const meta = {
  title: 'Domains/Dev/Project/SuggestionsNotice',
  component: SuggestionsNotice,
  args: {
    name: 'Сайт клієнта 1',
    count: 5,
    linking: false,
    onReview: () => undefined,
    onLinkAll: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      // The sheet's content width (600px sheet − its padding): text on top, buttons under it.
      <div className="w-138">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SuggestionsNotice>

export default meta
type Story = StoryObj<typeof meta>

export const Five: Story = {}
export const One: Story = { args: { count: 1 } }
export const Two: Story = { args: { count: 2 } }
export const Linking: Story = { args: { linking: true } }
/** A long name ends with «…» (the whole headline is in the tooltip), the block keeps its width. */
export const LongName: Story = {
  args: { name: 'old-prototype-with-a-very-long-project-name-for-overflow-checks', count: 24 }
}
/** Room for both: the buttons move to the right of the text. */
export const Wide: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-200">
        <Story />
      </div>
    )
  ]
}
