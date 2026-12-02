import type { Meta, StoryObj } from '@storybook/react-vite'
import { ThemePicker } from './theme-picker'

const meta = {
  title: 'Domains/Settings/ThemePicker',
  component: ThemePicker,
  args: { value: 'system', onChange: () => undefined }
} satisfies Meta<typeof ThemePicker>

export default meta
type Story = StoryObj<typeof meta>

export const System: Story = {}
export const Light: Story = { args: { value: 'light' } }
export const Dark: Story = { args: { value: 'dark' } }
