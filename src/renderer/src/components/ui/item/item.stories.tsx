import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Lightbulb } from 'lucide-react'
import { Button } from '../button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle
} from '../item'

const VARIANTS = ['default', 'outline', 'muted', 'active'] as const

const meta = { title: 'UI/Item', component: Item } satisfies Meta<typeof Item>

export default meta
type Story = StoryObj<typeof meta>

export const Variants: Story = {
  render: (): ReactElement => (
    <ItemGroup className="w-96 gap-2">
      {VARIANTS.map((variant) => (
        <Item key={variant} variant={variant}>
          <ItemMedia variant="icon">
            <Lightbulb />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Варіант «{variant}»</ItemTitle>
            <ItemDescription>Короткий опис запису</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button variant="soft" size="sm">
              Відкрити
            </Button>
          </ItemActions>
        </Item>
      ))}
    </ItemGroup>
  )
}

export const Sizes: Story = {
  render: (): ReactElement => (
    <ItemGroup className="w-96 gap-2">
      {(['default', 'sm', 'xs'] as const).map((size) => (
        <Item key={size} size={size} variant="muted">
          <ItemContent>
            <ItemTitle>Розмір «{size}»</ItemTitle>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  )
}
