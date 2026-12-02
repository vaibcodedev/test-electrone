import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LayoutGrid, List } from 'lucide-react'
import { Segmented } from './segmented'

type View = 'all' | 'open' | 'done'
const OPTIONS: { value: View; label: string; count?: number }[] = [
  { value: 'all', label: 'Усі', count: 24 },
  { value: 'open', label: 'Відкриті', count: 9 },
  { value: 'done', label: 'Завершені', count: 15 }
]

const meta = {
  title: 'Common/Form/Segmented',
  component: Segmented,
  args: { options: OPTIONS, value: 'all', onChange: () => undefined, label: 'Показати' }
} satisfies Meta<typeof Segmented>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ size }: { size?: 'sm' | 'xs' | 'default' }): ReactElement {
  const [value, setValue] = useState<View>('open')
  return (
    <Segmented options={OPTIONS} value={value} onChange={setValue} size={size} label="Показати" />
  )
}

export const Playground: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
export const Sizes: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col items-start gap-3">
      <Demo size="xs" />
      <Demo size="sm" />
      <Demo size="default" />
    </div>
  )
}
/** Icon-only segments explain themselves in a tooltip (`title`). */
export const IconOnly: Story = {
  args: {
    options: [
      { value: 'list', label: <List />, title: 'Список' },
      { value: 'grid', label: <LayoutGrid />, title: 'Плитки' }
    ],
    value: 'list'
  }
}
