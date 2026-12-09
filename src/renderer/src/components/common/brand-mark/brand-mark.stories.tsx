import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BrandMark } from './'

const meta = {
  title: 'Common/BrandMark',
  component: BrandMark,
  args: { className: 'size-16 text-foreground' }
} satisfies Meta<typeof BrandMark>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** On the lime card of the sidebar: ink tile, lime mark. */
export const OnInk: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-3">
      {['size-8', 'size-12', 'size-16'].map((size) => (
        <div
          key={size}
          className={`flex ${size} items-center justify-center rounded-full bg-lime-foreground text-lime`}
        >
          <BrandMark className="size-3/4" />
        </div>
      ))}
    </div>
  )
}
