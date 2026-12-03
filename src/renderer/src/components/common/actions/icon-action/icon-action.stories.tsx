import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronDown, MoreHorizontal, Pencil, Star, Trash2 } from 'lucide-react'
import { IconAction } from './'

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

/** Another variant where the place asks for it: a soft menu trigger, a lime split button. */
export const Variants: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-2">
      <IconAction label="Меню дошки" variant="soft" size="icon-sm">
        <MoreHorizontal />
      </IconAction>
      <IconAction label="Вибрати тип" variant="lime" size="icon">
        <ChevronDown />
      </IconAction>
    </div>
  )
}
