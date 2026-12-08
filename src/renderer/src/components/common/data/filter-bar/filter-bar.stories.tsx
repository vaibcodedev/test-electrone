import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FilterBar } from './'
import { FilterChips } from '../filter-chips'
import { SearchInput } from '../search-input'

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

const secondary = (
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

/** `secondary` follows the chips in their column (it wraps under them only when the row is tight). */
export const WithSecondary: Story = { args: { secondary } }

/** No chips (nothing to choose among them): `secondary` takes their place on the first line. */
export const SecondaryOnly: Story = { args: { chips: undefined, secondary } }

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

/** A narrow column (960 with the AI chat): the search drops to its own line and takes all of it, edge to edge. */
export const Narrow: Story = {
  render: (args): ReactElement => (
    <div className="w-80">
      <FilterBar {...args} />
    </div>
  )
}
