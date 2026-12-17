import type { ReactElement } from 'react'
import type { Note } from '@shared/domain/notes'
import { fmtRelative } from '@/lib/format/format'
import { textPreviewLine } from '@/lib/format/text-preview'
import { PreviewText } from '@/components/common/record/preview-text'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { TagList } from '@/components/common/record/tags'
import { ListItem } from '@/components/common/data/list-item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { MissingText } from '@/components/common/feedback/missing-text'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { NO_TEXT } from '../../model/constants'

/** A note in the master list: title, two lines of text, one meta line (folder · tags … time). */
export function NoteRow({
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
  // Plain text without the title repeated; a checklist reads «Готово N з M · …».
  const text = textPreviewLine(note.body, note.title)
  return (
    <ListItem active={active} onClick={onOpen} menu={menu}>
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-body font-medium">{note.title}</span>
        <FavoriteMark entity={{ type: 'note', id: note.id }} onInk={active} />
      </div>
      {text ? (
        <div
          className={cn(
            'mt-1 line-clamp-2 text-caption',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          <PreviewText body={note.body} title={note.title} inline />
        </div>
      ) : (
        <div className="mt-1 text-caption">
          <MissingText onInk={active}>{NO_TEXT}</MissingText>
        </div>
      )}
      {/* One meta line: folder · tags … time (time never drops to its own row). */}
      <div className="mt-2 flex min-w-0 items-center gap-1.5">
        {note.folder && (
          <Badge
            variant="outline"
            truncate
            className={cn('h-5 max-w-40', active && 'border-ink-foreground/20 text-ink-foreground')}
          >
            {note.folder}
          </Badge>
        )}
        <div className="flex min-w-0 flex-1 overflow-hidden">
          <TagList tags={note.tags} max={2} className="flex-nowrap" />
        </div>
        <span
          className={cn(
            'ml-auto shrink-0 text-meta whitespace-nowrap',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          {fmtRelative(note.updatedAt)}
        </span>
      </div>
    </ListItem>
  )
}
