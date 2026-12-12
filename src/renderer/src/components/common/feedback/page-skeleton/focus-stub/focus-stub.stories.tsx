import type { Meta, StoryObj } from '@storybook/react-vite'
import { FocusStub } from './focus-stub'

const meta = {
  title: 'Common/Feedback/FocusStub',
  component: FocusStub,
  decorators: [
    (Story) => (
      <div className="flex h-[640px] flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FocusStub>

export default meta
type Story = StoryObj<typeof meta>

/** A trainer while it loads: the progress row and one centred card. */
export const Default: Story = {}
