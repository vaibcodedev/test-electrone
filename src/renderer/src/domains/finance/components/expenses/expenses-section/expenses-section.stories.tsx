import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExpensesSection } from './'

const meta = {
  title: 'Domains/Finance/ExpensesSection',
  component: ExpensesSection,
  args: { month: '2026-12', onAdd: () => undefined, onEdit: () => undefined }
} satisfies Meta<typeof ExpensesSection>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
