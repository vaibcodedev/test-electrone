import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pencil, Star, Trash2 } from 'lucide-react'
import { IconAction } from './icon-action'

const meta = {
  title: 'Common/Actions/IconAction',
  component: IconAction,
  args: { label: 'Редагувати', children: <Pencil /> }
} satisfies Meta<typeof IconAction>

export default meta
type Story = StoryObj<typeof meta>

/** Hover or focus: the tooltip repeats the label (and the shortcut, if any). */
export const Playground: Story = {}

export const WithShortcut: Story = { args: { shortcut: 'E', size: 'icon-sm' } }

export const Disabled: Story = { args: { disabled: true } }

export const Toolbar: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-1">
      <IconAction label="В обране">
        <Star />
      </IconAction>
      <IconAction label="Редагувати" shortcut="E">
        <Pencil />
      </IconAction>
      <IconAction label="У кошик">
        <Trash2 />
      </IconAction>
    </div>
  )
}
