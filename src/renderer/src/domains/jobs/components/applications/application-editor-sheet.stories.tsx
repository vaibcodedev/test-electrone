import type { Meta, StoryObj } from '@storybook/react-vite'
import { ApplicationEditorSheet } from './application-editor-sheet'
import { BOARDS, DETAILS } from '../jobs.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Jobs/Applications/ApplicationEditorSheet',
  component: ApplicationEditorSheet,
  args: { applicationId: 'a1', onClose: () => undefined }
} satisfies Meta<typeof ApplicationEditorSheet>

export default meta
type Story = StoryObj<typeof meta>

export const Open: Story = {
  decorators: [
    seeded([
      [['jobs', 'get', 'a1'], DETAILS],
      [['jobs', 'boards', { includeInactive: true }], BOARDS]
    ])
  ]
}
/** The record is still loading. */
export const Loading: Story = {}
/** The record was moved to the trash. */
export const Missing: Story = { decorators: [seeded([[['jobs', 'get', 'a1'], null]])] }
export const Closed: Story = { args: { applicationId: null } }
