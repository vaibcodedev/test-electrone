import type { Meta, StoryObj } from '@storybook/react-vite'
import { SettingsLink } from './settings-link'

const meta = {
  title: 'Domains/Guide/Blocks/SettingsLink',
  component: SettingsLink,
  args: { section: 'backup', children: 'Відкрити налаштування копій' }
} satisfies Meta<typeof SettingsLink>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
