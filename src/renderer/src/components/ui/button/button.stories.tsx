import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Plus } from 'lucide-react'
import { Button } from '../button'

const VARIANTS = [
  'default',
  'lime',
  'soft',
  'subtle',
  'outline',
  'ghost',
  'destructive',
  'field',
  'link'
] as const
const SIZES = ['xs', 'sm', 'default', 'lg'] as const

const meta = {
  title: 'UI/Button',
  component: Button,
  args: { children: 'Зберегти' }
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = { args: { variant: 'lime' } }

export const Variants: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-wrap items-center gap-3">
      {VARIANTS.map((variant) => (
        <Button key={variant} {...args} variant={variant}>
          {variant}
        </Button>
      ))}
    </div>
  )
}

export const Disabled: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-wrap items-center gap-3">
      {VARIANTS.map((variant) => (
        <Button key={variant} {...args} variant={variant} disabled>
          {variant}
        </Button>
      ))}
    </div>
  )
}

export const Sizes: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-wrap items-center gap-3">
      {SIZES.map((size) => (
        <Button key={size} {...args} variant="lime" size={size}>
          {size}
        </Button>
      ))}
    </div>
  )
}

export const Icons: Story = {
  render: (): ReactElement => (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="lime">
        <Plus /> Додати
      </Button>
      {(['icon-xs', 'icon-sm', 'icon', 'icon-lg'] as const).map((size) => (
        <Button key={size} variant="soft" size={size} aria-label="Додати">
          <Plus />
        </Button>
      ))}
    </div>
  )
}

/** `code` sits on a code block (ink in both themes), not on a card. */
export const OnCode: Story = {
  render: (): ReactElement => (
    <div className="flex gap-3 rounded-xl bg-ink p-4">
      <Button variant="code" size="sm">
        Форматувати
      </Button>
      <Button variant="code" size="sm" disabled>
        Копіювати
      </Button>
    </div>
  )
}
