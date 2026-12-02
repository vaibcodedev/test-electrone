import type { Meta, StoryObj } from '@storybook/react-vite'
import { CARD_ACTION, CHECKLIST_ACTION, NOTE_ACTION, SNIPPET_ACTION } from '../ai-chat.fixtures'
import { Teaser } from './action-teaser'

const meta = {
  title: 'Domains/AiChat/ActionTeaser',
  component: Teaser,
  args: { action: NOTE_ACTION }
} satisfies Meta<typeof Teaser>

export default meta
type Story = StoryObj<typeof meta>

export const Text: Story = {}
export const Code: Story = { args: { action: SNIPPET_ACTION } }
export const List: Story = { args: { action: CHECKLIST_ACTION } }
export const CardChecks: Story = { args: { action: CARD_ACTION } }
