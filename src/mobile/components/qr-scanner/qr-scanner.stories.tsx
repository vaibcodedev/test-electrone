import type { Meta, StoryObj } from '@storybook/react-vite'
import { QrScanner } from './qr-scanner'

const meta = {
  title: 'Mobile/QrScanner',
  component: QrScanner,
  args: { onCode: (): void => undefined }
} satisfies Meta<typeof QrScanner>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
