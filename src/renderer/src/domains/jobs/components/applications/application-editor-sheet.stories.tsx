import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApplicationEditorSheet } from './application-editor-sheet'
import { BOARDS, DETAILS } from '../jobs.fixtures'
import { seed } from '../jobs.decorators'

const meta = {
  title: 'Domains/Jobs/Applications/ApplicationEditorSheet',
  component: ApplicationEditorSheet,
  args: { applicationId: 'a1', onClose: () => undefined }
} satisfies Meta<typeof ApplicationEditorSheet>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {
  decorators: [
    seed([
      [['jobs', 'get', 'a1'], DETAILS],
      [['jobs', 'boards', { includeInactive: true }], BOARDS]
    ])
  ]
}
/** The record is still loading. */
export const Loading: Story = {}
/** The record was moved to the trash. */
export const Missing: Story = { decorators: [seed([[['jobs', 'get', 'a1'], null]])] }
export const Closed: Story = { args: { applicationId: null } }
