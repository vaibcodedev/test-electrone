import type { Meta, StoryObj } from '@storybook/react-vite'
import { P } from './paragraph'

const meta = {
  title: 'Domains/Guide/Blocks/P',
  component: P,
  args: {
    children: 'Vault зберігає всі дані локально, на вашому комп’ютері, без входу й синхронізації.'
  }
} satisfies Meta<typeof P>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
