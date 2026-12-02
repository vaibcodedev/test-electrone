import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useFold } from '@/hooks/ui/use-fold'
import { FoldButton } from './fold-button'

const FILES = [
  'План.md',
  'Макет.fig',
  'Звіт.pdf',
  'Скрін 1.png',
  'Скрін 2.png',
  'Архів.zip',
  'Лог.txt'
]

function FoldDemo({ items }: { items: readonly string[] }): ReactElement {
  const fold = useFold(items)
  return (
    <div className="flex w-64 flex-col gap-1 text-body">
      {fold.shown.map((name) => (
        <span key={name}>{name}</span>
      ))}
      <FoldButton fold={fold} />
    </div>
  )
}

// The stories build the `fold` prop themselves (useFold), so `args` stay untyped.
const meta: Meta = { title: 'Common/Data/FoldButton', component: FoldButton }

export default meta
type Story = StoryObj

/** More than 5 rows: «Показати ще N» / «Згорнути». */
export const Foldable: Story = { render: (): ReactElement => <FoldDemo items={FILES} /> }

/** The list fits: no button. */
export const Fits: Story = { render: (): ReactElement => <FoldDemo items={FILES.slice(0, 3)} /> }
