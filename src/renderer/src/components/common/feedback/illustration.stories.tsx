import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Illustration, type IllustrationName } from './illustration'

const NAMES: IllustrationName[] = [
  '3d-coin',
  'bookmark',
  'boy',
  'bulb',
  'chart',
  'chat',
  'chat-bubble',
  'chat-text',
  'computer',
  'copy',
  'cube',
  'explorer',
  'file',
  'file-text',
  'flag',
  'headphone',
  'mail',
  'map-pin',
  'money',
  'money-bag',
  'moon',
  'new-folder',
  'notebook',
  'paint-kit',
  'picture',
  'pin',
  'puzzle',
  'rocket',
  'scissor',
  'star',
  'target',
  'tea-cup',
  'thumb-up',
  'tick',
  'tool',
  'trash-can',
  'travel',
  'trophy',
  'wallet'
]

const meta = {
  title: 'Common/Feedback/Illustration',
  component: Illustration,
  args: { name: 'rocket' }
} satisfies Meta<typeof Illustration>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const Sizes: Story = {
  render: (): ReactElement => (
    <div className="flex items-end gap-6">
      {(['md', 'lg', 'hero'] as const).map((size) => (
        <Illustration key={size} name="trophy" size={size} />
      ))}
    </div>
  )
}

/** Every picture the app has; one per screen, see docs/design-system.md → Ілюстрації. */
export const Gallery: Story = {
  render: (): ReactElement => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-4">
      {NAMES.map((name) => (
        <div
          key={name}
          className="flex flex-col items-center gap-1 text-meta text-muted-foreground"
        >
          <Illustration name={name} />
          {name}
        </div>
      ))}
    </div>
  )
}
