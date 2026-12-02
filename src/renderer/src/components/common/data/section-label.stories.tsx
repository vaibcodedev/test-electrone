import type { Meta, StoryObj } from '@storybook/react-vite'
import { Plus } from 'lucide-react'
import { IconAction } from '../actions/icon-action'
import { SectionLabel } from './section-label'

const meta = {
  title: 'Common/Data/SectionLabel',
  component: SectionLabel,
  args: { children: 'Мітки' }
} satisfies Meta<typeof SectionLabel>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithAction: Story = {
  args: {
    children: 'Зв’язки',
    action: (
      <IconAction label="Додати зв’язок">
        <Plus />
      </IconAction>
    )
  }
}
