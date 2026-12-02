import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Check } from 'lucide-react'
import { Badge } from '../badge'

const VARIANTS = [
  'soft',
  'default',
  'lime',
  'outline',
  'ink',
  'warn',
  'info',
  'success',
  'destructive'
] as const

const meta = {
  title: 'UI/Badge',
  component: Badge,
  args: { children: 'Мітка' }
} satisfies Meta<typeof Badge>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = { args: { variant: 'lime' } }

export const Variants: Story = {
  render: (): ReactElement => (
    <div className="flex flex-wrap items-center gap-2">
      {VARIANTS.map((variant) => (
        <Badge key={variant} variant={variant}>
          {variant}
        </Badge>
      ))}
    </div>
  )
}

export const WithIcon: Story = {
  render: (): ReactElement => (
    <Badge variant="success">
      <Check /> Готово
    </Badge>
  )
}

/** `truncate`: a long text ends with «…» and the badge shrinks in a flex row. */
export const Truncate: Story = {
  render: (): ReactElement => (
    <div className="flex w-48 gap-2">
      <Badge truncate variant="info">
        Дуже довга назва мітки, що не вміщається
      </Badge>
    </div>
  )
}
