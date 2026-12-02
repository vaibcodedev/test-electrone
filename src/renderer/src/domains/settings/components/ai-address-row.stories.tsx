import type { Meta, StoryObj } from '@storybook/react-vite'
import { AiAddressRow } from './ai-address-row'

const meta = {
  title: 'Domains/Settings/AiAddressRow',
  component: AiAddressRow,
  args: { value: 'http://localhost:11434/v1', onSave: () => undefined }
} satisfies Meta<typeof AiAddressRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { value: '' } }
