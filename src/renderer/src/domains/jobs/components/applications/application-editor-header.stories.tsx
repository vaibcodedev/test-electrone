import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApplicationEditorHeader } from './application-editor-header'
import { DETAILS, DETAILS_BARE } from '../jobs.fixtures'

const meta = {
  title: 'Domains/Jobs/Applications/ApplicationEditorHeader',
  component: ApplicationEditorHeader,
  args: {
    application: DETAILS,
    mode: { editing: false, setEditing: () => undefined },
    patch: () => undefined,
    onClose: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-[640px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ApplicationEditorHeader>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const Edit: Story = {
  args: { mode: { editing: true, setEditing: () => undefined, save: () => Promise.resolve(true) } }
}
export const Saved: Story = { args: { application: DETAILS_BARE } }
export const Rejected: Story = { args: { application: { ...DETAILS, status: 'rejected' } } }
