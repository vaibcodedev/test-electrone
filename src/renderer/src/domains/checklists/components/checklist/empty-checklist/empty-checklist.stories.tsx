import { createRef } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EmptyChecklist } from './'

const meta = {
  title: 'Domains/Checklists/EmptyChecklist',
  component: EmptyChecklist,
  args: {
    checklistId: 'c1',
    isRun: false,
    inputRef: createRef<HTMLInputElement>()
  }
} satisfies Meta<typeof EmptyChecklist>

export default meta
type Story = StoryObj<typeof meta>

export const Template: Story = {}
export const Run: Story = { args: { isRun: true } }
