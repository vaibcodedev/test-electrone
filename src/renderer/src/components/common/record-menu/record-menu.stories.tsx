import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pencil, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { defineRecordMenu } from './model'
import { bindMenu } from './model'
import { RecordMenu, RecordMenuButton, RecordMenuTile } from './record-menu'
import { RecordMenuHost } from './host/host'

interface Row {
  id: string
  title: string
}

/** A sample declaration: the same one gives the right click and the «⋯» of every row. */
const sampleMenu = defineRecordMenu<Row>({
  title: (r) => r.title,
  entity: (r) => ({ type: 'idea', id: r.id }),
  useGroups: () => ({
    open: [{ label: 'Редагувати', icon: Pencil, shortcut: 'E', run: () => undefined }],
    state: [
      { label: 'Працює', on: true, run: () => undefined },
      {
        label: 'Статус',
        items: [
          { label: 'Ідея', checked: true, run: () => undefined },
          { label: 'В роботі', checked: false, run: () => undefined }
        ]
      }
    ],
    danger: [
      {
        label: 'Видалити назавжди',
        icon: Trash2,
        destructive: true,
        confirm: { title: 'Видалити назавжди?', confirmLabel: 'Видалити' },
        run: () => undefined
      }
    ]
  })
})

const ROW: Row = { id: 'i1', title: 'Редизайн кабінету' }

const meta = {
  title: 'Common/RecordMenu/RecordMenu',
  decorators: [
    (Story): ReactElement => (
      <>
        <Story />
        <RecordMenuHost />
      </>
    )
  ]
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

/** Right click the row (or focus it and press Shift+F10) to open the menu. */
export const RightClickArea: Story = {
  render: (): ReactElement => (
    <RecordMenu def={sampleMenu} record={ROW} className="w-72 rounded-2xl border p-4 text-body">
      {ROW.title} — клацніть правою кнопкою
    </RecordMenu>
  )
}

/** «⋯» in a dense list: hidden until hover or keyboard focus. */
export const RowWithButtonOnHover: Story = {
  render: (): ReactElement => (
    <RecordMenu
      def={sampleMenu}
      record={ROW}
      className="flex w-72 items-center justify-between rounded-2xl border p-3 text-body"
    >
      <span>{ROW.title}</span>
      <RecordMenuButton onHover />
    </RecordMenu>
  )
}

/** A tile or card: «⋯» always in the top right corner. */
export const Tile: Story = {
  render: (): ReactElement => (
    <Card className="relative h-24 w-64 p-4">
      <RecordMenuTile menu={bindMenu(sampleMenu, ROW)} className="h-full">
        <span className="pr-10 text-body">{ROW.title}</span>
      </RecordMenuTile>
    </Card>
  )
}

/** The menu already open, as the host draws it (groups, a submenu, on/off and a choice with ✓, a destructive item). */
export const Open: Story = {
  render: (): ReactElement => (
    <RecordMenu def={sampleMenu} record={ROW} className="w-72 rounded-2xl border p-4 text-body">
      {ROW.title}
    </RecordMenu>
  ),
  play: ({ canvasElement }): void => {
    const area = canvasElement.querySelector('[data-record-menu]')
    area?.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 160, clientY: 60 })
    )
  }
}
