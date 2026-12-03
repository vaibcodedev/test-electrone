import type { ReactElement } from 'react'
import { FolderOpen } from 'lucide-react'
import type { StorageFolder } from '@shared/domain/system'
import { fmtBytes } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { IconAction } from '@/components/common/actions/icon-action'
import type { StoragePart } from '../../model/storage'

/** One legend line: swatch, name with its folder button, what it holds, size. */
export function StoragePartRow({
  part,
  onOpen
}: {
  part: StoragePart
  onOpen: (folder: StorageFolder) => void
}): ReactElement {
  const { folder } = part
  return (
    <li className="flex min-h-11 items-center gap-3">
      <span className={cn('size-2.5 shrink-0 rounded-full', part.fill)} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-1 text-body text-foreground">
          <span className="truncate">{part.label}</span>
          {folder && (
            <IconAction
              label={folder.label}
              className="text-muted-foreground"
              onClick={() => onOpen(folder.folder)}
            >
              <FolderOpen />
            </IconAction>
          )}
        </span>
        <span className="truncate text-meta text-muted-foreground">{part.hint}</span>
      </div>
      <span className="shrink-0 text-body text-muted-foreground tabular-nums">
        {part.bytes === null ? '—' : fmtBytes(part.bytes)}
      </span>
    </li>
  )
}
