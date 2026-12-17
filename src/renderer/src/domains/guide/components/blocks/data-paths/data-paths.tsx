import type { ReactElement } from 'react'
import { FolderOpen } from 'lucide-react'
import { api } from '@/api/client'
import { useApi } from '@/api/query'
import { fmtBytes } from '@/lib/format/format'
import { CopyButton } from '@/components/common/actions/copy-button'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle
} from '@/components/ui/item'
import { dataPathRows } from '../../../model/data-paths'

/** Where the data lives: the folders with copy buttons, «Відкрити папку даних» and the database size. */
export function DataPaths(): ReactElement {
  const { data: info } = useApi('settings', 'info')
  const rows = dataPathRows(info)
  return (
    <div className="flex flex-col gap-3">
      <ItemGroup className="gap-2">
        {rows.map((r) => (
          <Item key={r.label} variant="muted" size="sm">
            <ItemMedia variant="icon">
              <FolderOpen />
            </ItemMedia>
            <ItemContent className="min-w-0">
              <ItemTitle>{r.label}</ItemTitle>
              <ItemDescription className="selectable truncate font-mono text-caption">
                {r.path}
              </ItemDescription>
              <ItemDescription className="line-clamp-none text-caption">{r.hint}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <CopyButton text={r.path} />
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="lime" onClick={() => void api.settings.openDataDir()}>
          <FolderOpen /> Відкрити папку даних
        </Button>
        {info && (
          <span className="text-caption text-muted-foreground">
            Розмір бази: {fmtBytes(info.dbSizeBytes)}
          </span>
        )}
      </div>
    </div>
  )
}
