import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import { TagDot } from './tag-dot'

const meta = {
  title: 'Common/Record/TagDot',
  component: TagDot,
  args: { color: PALETTE[0] }
} satisfies Meta<typeof TagDot>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const Palette: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-2">
      {PALETTE.map((c) => (
        <TagDot key={c} color={c} />
      ))}
      <TagDot color={null} />
    </div>
  )
}
