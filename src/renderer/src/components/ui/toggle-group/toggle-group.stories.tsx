import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ToggleGroup, ToggleGroupItem } from '../toggle-group'

const VARIANTS = ['segment', 'chip', 'chip-neutral', 'outline', 'status', 'default'] as const

// `ToggleGroup` props are a union on `type`; the stories set it themselves, so `args` stay untyped.
const meta: Meta = { title: 'UI/ToggleGroup', component: ToggleGroup }

export default meta
type Story = StoryObj

export const Segment: Story = {
  render: (): ReactElement => (
    <ToggleGroup type="single" variant="segment" defaultValue="month">
      <ToggleGroupItem value="week">Тиждень</ToggleGroupItem>
      <ToggleGroupItem value="month">Місяць</ToggleGroupItem>
      <ToggleGroupItem value="year">Рік</ToggleGroupItem>
    </ToggleGroup>
  )
}

/** One single-choice group per variant. */
export const Variants: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-4">
      {VARIANTS.map((variant) => (
        <ToggleGroup key={variant} type="single" variant={variant} defaultValue="b">
          <ToggleGroupItem value="a">{variant} A</ToggleGroupItem>
          <ToggleGroupItem value="b">{variant} B</ToggleGroupItem>
          <ToggleGroupItem value="c">{variant} C</ToggleGroupItem>
        </ToggleGroup>
      ))}
    </div>
  )
}

/** `type="multiple"`: items are buttons with `aria-pressed`. */
export const MultipleChips: Story = {
  render: (): ReactElement => (
    <ToggleGroup type="multiple" variant="chip" defaultValue={['react', 'ts']}>
      <ToggleGroupItem value="react">React</ToggleGroupItem>
      <ToggleGroupItem value="ts">TypeScript</ToggleGroupItem>
      <ToggleGroupItem value="css">CSS</ToggleGroupItem>
      <ToggleGroupItem value="sql" disabled>
        SQL
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
