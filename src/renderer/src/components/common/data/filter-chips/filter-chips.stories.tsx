import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FilterChips } from './filter-chips'
import type { ChipOption } from './filter-chips-model'

const STAGES: ChipOption<string>[] = [
  { value: 'new', label: 'Нові', count: 12 },
  { value: 'work', label: 'В роботі', count: 5 },
  { value: 'wait', label: 'Очікують відповіді', count: 0 },
  { value: 'done', label: 'Завершені', count: 31 }
]

const meta = {
  title: 'Common/Data/FilterChips',
  component: FilterChips<string>,
  args: { options: STAGES, value: undefined, onChange: () => undefined, label: 'Стадія' }
} satisfies Meta<typeof FilterChips<string>>

export default meta
type Story = StoryObj<typeof meta>

function Controlled({ tone }: { tone?: 'accent' | 'neutral' }): ReactElement {
  const [value, setValue] = useState<string | undefined>('work')
  return (
    <FilterChips
      options={STAGES}
      value={value}
      onChange={setValue}
      allLabel="Усі"
      tone={tone}
      label="Стадія"
    />
  )
}

/** Click to select; a chip with `count: 0` is hidden unless it is selected. */
export const Accent: Story = { render: (): ReactElement => <Controlled /> }

/** Second and further groups of a filter row: selected chip is a neutral tint, not lime. */
export const Neutral: Story = { render: (): ReactElement => <Controlled tone="neutral" /> }

export const WithDotsAndSizes: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-3">
      {(['xs', 'sm', 'default'] as const).map((size) => (
        <FilterChips
          key={size}
          size={size}
          value="a"
          onChange={() => undefined}
          options={[
            { value: 'a', label: 'Djinni', dot: 'bg-chart-1', count: 8 },
            { value: 'b', label: 'DOU', dot: 'bg-chart-2', count: 3 }
          ]}
        />
      ))}
    </div>
  )
}

/** A long label ends with «…» (the full text is in the title). */
export const LongLabel: Story = {
  args: {
    value: 'x',
    options: [{ value: 'x', label: 'Дуже довга назва папки, що не вміщається у чип', count: 4 }]
  }
}

/** Nothing to pick (one chip, no selection): the row is not drawn — the story is empty on purpose. */
export const NothingToPick: Story = { args: { options: [STAGES[0]], allLabel: 'Усі' } }
