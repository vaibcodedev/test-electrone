import type { Meta, StoryObj } from '@storybook/react-vite'
import { MarkdownCheatsheet } from './markdown-cheatsheet'

const meta = {
  title: 'Common/Editor/MarkdownCheatsheet',
  component: MarkdownCheatsheet
} satisfies Meta<typeof MarkdownCheatsheet>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}
