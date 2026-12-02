import type { Meta, StoryObj } from '@storybook/react-vite'
import { createRef } from 'react'
import { PROPOSALS } from '../ai-chat.fixtures'
import { ActionDialog } from './action-dialog'

const meta = {
  title: 'Domains/AiChat/ActionDialog',
  component: ActionDialog,
  args: {
    proposal: PROPOSALS.card,
    chatId: 'chat1',
    messageId: 'm4',
    open: true,
    mode: 'view',
    onModeChange: () => undefined,
    onOpenChange: () => undefined,
    returnFocus: createRef<HTMLElement>()
  }
} satisfies Meta<typeof ActionDialog>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = {}
export const Edit: Story = { args: { mode: 'edit' } }
export const EventView: Story = { args: { proposal: PROPOSALS.event } }
export const ChecklistView: Story = { args: { proposal: PROPOSALS.checklist } }
export const AppendEdit: Story = { args: { proposal: PROPOSALS.append, mode: 'edit' } }
