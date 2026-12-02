import type { ReactElement } from 'react'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { entityMenu } from '@/features/record-menu/entity-menu'
import type { PaletteRef } from './model'

/** Right click on a record's row: the shared menu of a record known by its summary. «Відкрити» closes the palette. */
export function PaletteRecordRow({
  record,
  onOpen,
  children
}: {
  record: PaletteRef & { title: string }
  onOpen: () => void
  children: ReactElement
}): ReactElement {
  return (
    <RecordMenu
      asChild
      def={entityMenu}
      record={{ type: record.type, id: record.id, title: record.title }}
      ctx={{ onOpen }}
    >
      {children}
    </RecordMenu>
  )
}
