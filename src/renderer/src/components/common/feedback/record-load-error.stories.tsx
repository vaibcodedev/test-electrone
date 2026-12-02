import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordLoadError } from './record-load-error'

const meta = {
  title: 'Common/Feedback/RecordLoadError',
  component: RecordLoadError,
  args: { onRetry: () => undefined, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-96 w-[28rem] flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RecordLoadError>

export default meta
type Story = StoryObj<typeof meta>

/** Inside a Sheet or Dialog: only the ✕ bar and the error. */
export const InSheet: Story = {}

/** `pane`: beside a list (MasterDetail), drawn as a card like DetailPane. */
export const Pane: Story = { args: { pane: true } }
