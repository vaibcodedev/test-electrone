import type { ReactElement } from 'react'
import { RecordMenu } from '@/components/common/record-menu'
import { entityMenu } from '@/components/common/record-menu'
import type { PaletteRef } from '../../model/palette'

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
