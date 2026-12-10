import type { Meta, StoryObj } from '@storybook/react-vite'
import { CodeView } from './code-view'

const meta = {
  title: 'Mobile/CodeView',
  component: CodeView,
  args: { text: 'npm install motion', label: 'Встановлення', lang: 'bash' }
} satisfies Meta<typeof CodeView>

export default meta
type Story = StoryObj<typeof meta>

export const Code: Story = {}

export const Text: Story = {
  args: {
    label: 'Текст',
    lang: undefined,
    text: 'Hi {client}, thanks for getting back to me!\nHow I would approach it: …'
  }
}
