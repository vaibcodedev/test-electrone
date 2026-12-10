import type { Meta, StoryObj } from '@storybook/react-vite'
import { SafeMarkdown } from './safe-markdown'

const meta = {
  title: 'Mobile/SafeMarkdown',
  component: SafeMarkdown,
  args: {
    source:
      '## Заголовок\n\nТекст із [посиланням](https://example.com) і `кодом`.\n\n- [x] зроблено\n- [ ] ні\n\n![схема](https://example.com/a.png)\n\n<b>HTML не показується</b>'
  }
} satisfies Meta<typeof SafeMarkdown>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
