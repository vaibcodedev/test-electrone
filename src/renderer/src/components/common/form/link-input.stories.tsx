import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../record/record-mode'
import { LinkInput } from './link-input'

const meta = {
  title: 'Common/Form/LinkInput',
  component: LinkInput,
  args: { value: 'https://example.com/vacancy/42', onSave: () => undefined, label: 'Посилання' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LinkInput>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
export const Empty: Story = { args: { value: '' } }
/** A text that is not a link shows the error and is not saved. */
export const NotALink: Story = { args: { value: 'не посилання' } }
/** `strict: false`: a link or plain text (an office address). */
export const Lenient: Story = { args: { value: 'Офіс, Хрещатик 1', strict: false } }
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <LinkInput {...args} />
    </RecordMode>
  )
}
