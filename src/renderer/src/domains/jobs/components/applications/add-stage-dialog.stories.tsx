import type { Meta, StoryObj } from '@storybook/react-vite'
import { AddStageDialog } from './add-stage-dialog'

const meta = {
  title: 'Domains/Jobs/Applications/AddStageDialog',
  component: AddStageDialog,
  args: { applicationId: 'a1', open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof AddStageDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Screening: Story = {}
export const TestTask: Story = { args: { defaultKind: 'test_task' } }
export const Scheduling: Story = {
  args: { title: 'Коли співбесіда?', context: 'Senior React Developer · Northwind Studio' }
}
export const Closed: Story = { args: { open: false } }
