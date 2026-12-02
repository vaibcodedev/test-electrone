import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger
} from '../context-menu'

const meta = { title: 'UI/ContextMenu', component: ContextMenu } satisfies Meta<typeof ContextMenu>

export default meta
type Story = StoryObj<typeof meta>

/** Right click on the area. */
export const Default: Story = {
  render: (): ReactElement => (
    <ContextMenu>
      <ContextMenuTrigger className="flex h-32 w-72 items-center justify-center rounded-2xl border border-dashed">
        Клацніть правою кнопкою
      </ContextMenuTrigger>
      <ContextMenuContent className="w-56">
        <ContextMenuItem>
          Відкрити <ContextMenuShortcut>Enter</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuCheckboxItem checked>Закріплено</ContextMenuCheckboxItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive">Видалити</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}
