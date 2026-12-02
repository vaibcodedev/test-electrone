import { createRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EmptyChecklist } from './empty-checklist'

const meta = {
  title: 'Domains/Checklists/EmptyChecklist',
  component: EmptyChecklist,
  args: {
    checklistId: 'c1',
    isRun: false,
    editing: false,
    onStartAdding: () => undefined,
    inputRef: createRef<HTMLInputElement>()
  }
} satisfies Meta<typeof EmptyChecklist>

export default meta
type Story = StoryObj<typeof meta>

export const TemplateReading: Story = {}
export const TemplateEditing: Story = { args: { editing: true } }
export const Run: Story = { args: { isRun: true } }
