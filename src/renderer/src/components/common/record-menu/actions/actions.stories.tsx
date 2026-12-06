import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Flag } from 'lucide-react'
import { seeded } from '@/lib/storybook/seed'
import { SAMPLE_TAGS } from '@/lib/storybook/sample-data'
import { defineRecordMenu } from '../model'
import { RecordMenu } from '../record-menu'
import { RecordMenuHost } from '../host'
import { choiceSubmenu, useTagsSubmenu } from './actions'

interface Row {
  id: string
  title: string
  priority: 'low' | 'high'
}

const PRIORITY = { low: 'Низький', high: 'Високий' }

/** A declaration built from the shared pieces: a choice submenu, the tags submenu, and (by the host) pin / favourite / copy link. */
const menu = defineRecordMenu<Row>({
  title: (r) => r.title,
  entity: (r) => ({ type: 'idea', id: r.id }),
  useGroups: (r) => ({
    state: [
      choiceSubmenu(
        'Пріоритет',
        Flag,
        ['low', 'high'] as const,
        r.priority,
        (v) => PRIORITY[v],
        () => undefined
      ),
      useTagsSubmenu([SAMPLE_TAGS[0]], () => undefined)
    ]
  })
})

const ROW: Row = { id: 'i1', title: 'Редизайн кабінету', priority: 'high' }

/** The shared building blocks of record menus (actions.tsx): shown through a real menu. */
const meta = {
  title: 'Common/RecordMenu/Actions',
  decorators: [
    seeded([
      [['pins', 'refs', 'pin'], [{ type: 'idea', id: 'i1' }]],
      [['pins', 'refs', 'favorite'], []],
      [['tags', 'list'], SAMPLE_TAGS]
    ]),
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

/** «Закріпити» / «В обране» / «Копіювати посилання», «Пріоритет ›» and «Мітки ›». */
export const SharedItems: Story = {
  render: (): ReactElement => (
    <RecordMenu def={menu} record={ROW} className="w-72 rounded-2xl border p-4 text-body">
      {ROW.title}
    </RecordMenu>
  ),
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
