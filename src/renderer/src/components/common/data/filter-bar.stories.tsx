import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FilterBar } from './filter-bar'
import { FilterChips } from './filter-chips'
import { SearchInput } from './search-input'

const STAGES = [
  { value: 'new', label: 'Нові', count: 12 },
  { value: 'work', label: 'В роботі', count: 5 },
  { value: 'done', label: 'Завершені', count: 31 }
]

const meta = {
  title: 'Common/Data/FilterBar',
  component: FilterBar,
  args: {
    chips: <FilterChips options={STAGES} value="work" onChange={() => undefined} allLabel="Усі" />,
    trailing: <SearchInput value="" onChange={() => undefined} />
  }
} satisfies Meta<typeof FilterBar>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** A second line under the row (`secondary`). */
export const WithSecondary: Story = {
  args: {
    secondary: (
      <FilterChips
        tone="neutral"
        options={[
          { value: 'a', label: 'Djinni', dot: 'bg-chart-1' },
          { value: 'b', label: 'DOU', dot: 'bg-chart-2' }
        ]}
        value={undefined}
        onChange={() => undefined}
        allLabel="Усі сайти"
      />
    )
  }
}

/** Many chips wrap in their own column; the search stays on the first line. */
export const ManyChips: Story = {
  render: (args): ReactElement => (
    <div className="max-w-3xl">
      <FilterBar
        {...args}
        chips={
          <FilterChips
            options={Array.from({ length: 12 }, (_, i) => ({
              value: `s${i}`,
              label: `Стадія номер ${i + 1}`
            }))}
            value={undefined}
            onChange={() => undefined}
          />
        }
      />
    </div>
  )
}

/** `emptyBase`: the section has no records at all, so the row is not drawn (the story is empty on purpose). */
export const EmptyBase: Story = { args: { emptyBase: true } }
