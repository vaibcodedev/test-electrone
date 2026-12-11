import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState, type ReactElement } from 'react'
import { FilterPick } from './filter-pick'

const FOLDERS = [
  'Робота',
  'Клієнти',
  'Особисте',
  'Тека 2',
  'Тека 10',
  'Дуже довга назва теки з нотатками'
]

/** Opens the list under the row; the value lives in the story. */
function Demo({ open: initial }: { open: boolean }): ReactElement {
  const [value, setValue] = useState<string | undefined>()
  const [open, setOpen] = useState(initial)
  return (
    <div className="flex max-w-sm flex-wrap items-center gap-2">
      <FilterPick
        open={open}
        onOpenChange={setOpen}
        onChange={setValue}
        control={{
          kind: 'pick',
          id: 'folder',
          allLabel: 'Усі теки',
          resetLabel: 'Скинути теку',
          find: 'Знайти теку…',
          value,
          groups: [{ options: FOLDERS.map((f, i) => ({ value: f, label: f, count: i + 1 })) }]
        }}
      />
    </div>
  )
}

const meta = {
  title: 'Mobile/FilterPick',
  component: Demo,
  args: { open: false }
} satisfies Meta<typeof Demo>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}

export const Open: Story = { args: { open: true } }
