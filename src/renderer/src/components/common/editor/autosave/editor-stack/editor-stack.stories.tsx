import type { Meta, StoryObj } from '@storybook/react-vite'
import { EditorStack } from './editor-stack'

/** Vertical rhythm for editor bodies: one gap everywhere. */
const meta = {
  title: 'Common/Editor/EditorStack',
  component: EditorStack,
  args: {
    children: [
      <div key="a" className="rounded-xl bg-foreground/5 p-3 text-body">
        Перший блок
      </div>,
      <div key="b" className="rounded-xl bg-foreground/5 p-3 text-body">
        Другий блок
      </div>,
      <div key="c" className="rounded-xl bg-foreground/5 p-3 text-body">
        Третій блок
      </div>
    ]
  }
} satisfies Meta<typeof EditorStack>

export default meta
type Story = StoryObj<typeof meta>

export const Stack: Story = {}
