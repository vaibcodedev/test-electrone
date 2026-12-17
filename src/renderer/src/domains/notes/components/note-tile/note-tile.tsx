import type { ReactElement } from 'react'
import type { Note } from '@shared/domain/notes'
import { fmtRelative } from '@/lib/format/format'
import { textPreviewLines } from '@/lib/format/text-preview'
import { PreviewText } from '@/components/common/record/preview-text'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { TextTileFooter } from '@/components/common/record/text-tile-footer'
import { FIT_SHRINK } from '@/components/common/data/fit-row'
import { TagList } from '@/components/common/record/tags'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { NO_TEXT } from '../../model/constants'

/**
 * A note in the grid («Плитки»): title in two lines, three lines of its text (markdown stripped, the title not
 * repeated, a checklist as «Готово N з M» and its open items), then one bottom row — folder, tags, the time.
 * A note without text says so instead of leaving a hole; every tile is one height.
 */
export function NoteTile({
  note,
  active,
  onOpen,
  menu
}: {
  note: Pick<Note, 'id' | 'title' | 'body' | 'folder' | 'tags' | 'updatedAt'>
  active: boolean
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const preview = textPreviewLines(note.body, note.title)
  return (
    <RecordCard
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      className={TEXT_TILE.card}
      data-note-tile
    >
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'note', id: note.id }}>
        {note.title}
      </RecordCard.Title>
      <RecordCard.Menu onHover />
      <RecordCard.Description className={TEXT_TILE.preview}>
        {preview ? (
          <PreviewText body={note.body} title={note.title} />
        ) : (
          <MissingText>{NO_TEXT}</MissingText>
        )}
      </RecordCard.Description>
      <TextTileFooter time={fmtRelative(note.updatedAt)}>
        {note.folder && (
          <Badge variant="outline" truncate className={FIT_SHRINK}>
            {note.folder}
          </Badge>
        )}
        {note.tags.length > 0 && <TagList tags={note.tags} max={2} className={TEXT_TILE.tags} />}
      </TextTileFooter>
    </RecordCard>
  )
}
