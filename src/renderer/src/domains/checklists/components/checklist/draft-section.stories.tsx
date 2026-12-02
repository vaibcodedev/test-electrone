import type { Meta, StoryObj } from '@storybook/react-vite'
import { DraftSection } from './draft-section'

const meta = {
  title: 'Domains/Checklists/DraftSection',
  component: DraftSection,
  args: {
    checklistId: 'c1',
    name: 'Після релізу',
    onRename: () => undefined,
    onRemove: () => undefined
  }
} satisfies Meta<typeof DraftSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
