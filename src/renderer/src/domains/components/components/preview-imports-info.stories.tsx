import type { Meta, StoryObj } from '@storybook/react-vite'
import { PreviewImportsInfo } from './preview-imports-info'

const meta = {
  title: 'Domains/Components/PreviewImportsInfo',
  component: PreviewImportsInfo
} satisfies Meta<typeof PreviewImportsInfo>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}
