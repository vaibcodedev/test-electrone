import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplateFill } from './template-fill'

const meta = {
  title: 'Mobile/TemplateFill',
  component: TemplateFill,
  args: {
    versions: [
      {
        name: '',
        body: 'Hi {client}, I read your post about {task}.\n\nI have done exactly this for {similar_project}.'
      },
      { name: 'English short', body: 'Hi {client}! Can start {start_date}.' }
    ]
  }
} satisfies Meta<typeof TemplateFill>

export default meta
type Story = StoryObj<typeof meta>

export const Versions: Story = {}

export const NoVariables: Story = {
  args: { versions: [{ name: '', body: 'Дякую за розмову!' }] }
}
