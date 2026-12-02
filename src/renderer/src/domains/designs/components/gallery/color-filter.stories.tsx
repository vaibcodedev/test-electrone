import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { COLORS } from '../designs.fixtures'
import { ColorFilter } from './color-filter'

function Stateful({
  palette,
  initial
}: {
  palette: string[]
  initial: string | undefined
}): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="h-72">
      <ColorFilter palette={palette} value={value} onChange={setValue} />
    </div>
  )
}

const meta = {
  title: 'Domains/Designs/ColorFilter',
  component: Stateful,
  args: { palette: [...COLORS, ...COLORS.map((c) => c.toUpperCase())], initial: undefined }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
export const Chosen: Story = { args: { initial: COLORS[2] } }
