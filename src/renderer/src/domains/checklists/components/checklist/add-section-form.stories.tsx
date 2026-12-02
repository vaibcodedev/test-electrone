import type { Meta, StoryObj } from '@storybook/react-vite'
import { AddSectionForm } from './add-section-form'

const meta = {
  title: 'Domains/Checklists/AddSectionForm',
  component: AddSectionForm,
  args: { onAdd: () => undefined }
} satisfies Meta<typeof AddSectionForm>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
