import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Star } from 'lucide-react'
import { Toggle } from '../toggle'

const VARIANTS = ['default', 'chip', 'chip-neutral', 'segment', 'outline', 'status'] as const
const SIZES = ['xs', 'sm', 'default', 'lg'] as const

const meta = {
  title: 'UI/Toggle',
  component: Toggle,
  args: { children: 'Закріплено' }
} satisfies Meta<typeof Toggle>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = { args: { variant: 'chip' } }

/** Top row — off, bottom row — pressed. */
export const Variants: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-3">
      {[false, true].map((pressed) => (
        <div key={String(pressed)} className="flex flex-wrap items-center gap-2">
          {VARIANTS.map((variant) => (
            <Toggle key={variant} variant={variant} defaultPressed={pressed}>
              {variant}
            </Toggle>
          ))}
        </div>
      ))}
    </div>
  )
}

export const Sizes: Story = {
  render: (): ReactElement => (
    <div className="flex flex-wrap items-center gap-2">
      {SIZES.map((size) => (
        <Toggle key={size} variant="chip" size={size} defaultPressed>
          {size}
        </Toggle>
      ))}
    </div>
  )
}

export const WithIconAndDisabled: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-2">
      <Toggle variant="outline" aria-label="Обране">
        <Star />
      </Toggle>
      {/* A card corner's ★ beside «⋯»: 24px, the hit area 32px. */}
      <Toggle size="icon-xs" aria-label="Обране" defaultPressed className="on:text-warn">
        <Star className="fill-current" />
      </Toggle>
      <Toggle variant="chip" disabled>
        Недоступно
      </Toggle>
    </div>
  )
}
