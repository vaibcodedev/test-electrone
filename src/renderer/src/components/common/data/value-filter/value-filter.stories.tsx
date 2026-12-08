import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { naturalCompare } from '@shared/natural-sort'
import { PALETTE } from '@shared/colors'
import { ValueFilter } from './'

/** 32 folders, as on «Нотатки» with the «Багато» test set, in natural order (2 before 10). */
const FOLDERS = [
  ...Array.from({ length: 31 }, (_, i) => `Папка ${i + 1}`),
  'Папка з дуже довгою назвою для перевірки обрізання'
]
  .sort(naturalCompare)
  .map((f, i) => ({ value: f, label: f, count: (i % 4) + 1 }))

const meta = {
  title: 'Common/Data/ValueFilter',
  component: ValueFilter,
  args: {
    value: undefined,
    options: FOLDERS,
    onChange: () => undefined,
    allLabel: 'Усі теки',
    searchPlaceholder: 'Знайти теку…',
    resetLabel: 'Скинути теку'
  }
} satisfies Meta<typeof ValueFilter>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState<string | undefined>('Папка 2')
  return (
    <ValueFilter
      value={value}
      onChange={setValue}
      options={FOLDERS}
      allLabel="Усі теки"
      searchPlaceholder="Знайти теку…"
      resetLabel="Скинути теку"
    />
  )
}

export const All: Story = {}
export const Chosen: Story = { args: { value: 'Папка 10' } }
/** The long name ends with «…» in the button; the full one is in the tooltip. */
export const LongName: Story = { args: { value: FOLDERS[FOLDERS.length - 1].value } }
/** Without counts (companies, résumés): every value is offered. */
export const NoCounts: Story = {
  args: {
    allLabel: 'Усі компанії',
    options: ['Acme', 'Globex', 'Initech'].map((c) => ({ value: c, label: c }))
  }
}
/** Records with a colour (platforms): a dot before each name and before the chosen one in the button. */
export const WithDots: Story = {
  args: {
    allLabel: 'Усі платформи',
    value: 'upwork',
    options: [
      { value: 'upwork', label: 'Upwork', dot: PALETTE[4] },
      { value: 'fh', label: 'Freelancehunt', dot: PALETTE[1] },
      { value: 'direct', label: 'Без платформи' }
    ]
  }
}
export const Groups: Story = {
  args: {
    options: undefined,
    groups: [
      { heading: 'Стандартні', options: [{ value: 'proposal', label: 'Відгук', count: 12 }] },
      { heading: 'Мої', options: [{ value: 'Подяка', label: 'Подяка', count: 2 }] }
    ]
  }
}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
