import type { Meta, StoryObj } from '@storybook/react-vite'
import { ShortcutInput } from './shortcut-input'

const meta = {
  title: 'Domains/Settings/ShortcutInput',
  component: ShortcutInput,
  args: { value: 'CommandOrControl+Shift+Space', onChange: () => undefined, label: 'Швидкий запис' }
} satisfies Meta<typeof ShortcutInput>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { value: '' } }
