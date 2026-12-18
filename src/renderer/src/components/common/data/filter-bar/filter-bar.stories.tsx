import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FilterBar } from './'
import { FilterChips } from '../filter-chips'
import { SearchInput } from '../search-input'
import { QuickAdd } from '../../record/quick-add'
import { Segmented } from '../../form/segmented'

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

const add = (
  <QuickAdd
    label="Нова нотатка"
    value=""
    onValueChange={() => undefined}
    placeholder="Нова нотатка: назва й Enter"
  />
)

/** The page's toolbar: the quick-add field first, the chips, the search on the right — one height (h-9). */
export const WithAdd: Story = { args: { add } }

/** Too many chips beside the field: they go under it as one group; the search stays on the first line. */
export const WithAddManyChips: Story = {
  args: {
    add,
    chips: (
      <FilterChips
        options={Array.from({ length: 6 }, (_, i) => ({
          value: `s${i}`,
          label: `Стадія ${i + 1}`
        }))}
        value={undefined}
        onChange={() => undefined}
        allLabel="Усі"
      />
    )
  }
}

/** An empty base with the field: only the field stays, the filters keep their place unseen. */
export const WithAddEmptyBase: Story = { args: { add, emptyBase: true } }

/** The section's tabs first (Чек-листи): switching to a tab without the field doesn't move them. */
export const WithTabs: Story = {
  args: {
    add,
    chips: undefined,
    tabs: (
      <Segmented
        options={[
          { value: 'template', label: 'Шаблони' },
          { value: 'run', label: 'Запуски' }
        ]}
        value="template"
        onChange={() => undefined}
      />
    )
  }
}

/** A narrow column (960 with the AI chat): the field on its own line, the chips and the search under it. */
export const WithAddNarrow: Story = {
  args: { add },
  render: (args): ReactElement => (
    <div className="w-80">
      <FilterBar {...args} />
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
