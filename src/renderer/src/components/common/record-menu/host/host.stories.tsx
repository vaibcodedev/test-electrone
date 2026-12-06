import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Pencil, Trash2 } from 'lucide-react'
import { defineRecordMenu } from '../model'
import { RecordMenu } from '../record-menu'
import { RecordMenuHost } from './host'

interface Row {
  id: string
  title: string
}

const menu = defineRecordMenu<Row>({
  title: (r) => r.title,
  entity: (r) => ({ type: 'idea', id: r.id }),
  useGroups: () => ({
    open: [{ label: 'Редагувати', icon: Pencil, shortcut: 'E', run: () => undefined }],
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

/** The one menu of the whole window: it draws whichever request a row has opened. */
const meta = {
  title: 'Common/RecordMenu/RecordMenuHost',
  component: RecordMenuHost,
  decorators: [
    (Story): ReactElement => (
      <>
        <RecordMenu def={menu} record={ROW} className="w-72 rounded-2xl border p-4 text-body">
          {ROW.title}
        </RecordMenu>
        <Story />
      </>
    )
  ]
} satisfies Meta<typeof RecordMenuHost>

export default meta
type Story = StoryObj<typeof meta>

/** Nothing asked yet: the host draws nothing. */
export const Idle: Story = {}

/** A right click on the row opens the menu in the host. */
export const Open: Story = {
  play: ({ canvasElement }): void => {
    canvasElement
      .querySelector('[data-record-menu]')
      ?.dispatchEvent(
        new MouseEvent('contextmenu', {
          bubbles: true,
          cancelable: true,
          clientX: 160,
          clientY: 60
        })
      )
  }
}
