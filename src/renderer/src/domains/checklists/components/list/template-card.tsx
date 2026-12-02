import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Plus, Rocket } from 'lucide-react'
import type { Checklist } from '@shared/domain/checklists'
import { mdPreview, plural } from '@/lib/format/format'
import { TagList } from '@/components/common/record/tags'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { Button } from '@/components/ui/button'
import { Card, CardTitle } from '@/components/ui/card'
import { clickableProps } from '@/lib/platform/clickable'
import { bindMenu } from '@/components/common/record-menu'
import { RecordMenuTile } from '@/components/common/record-menu'
import { checklistMenu } from '../../model/menu'

export function TemplateCard({
  item,
  onLaunch
}: {
  item: Checklist
  onLaunch: () => void
}): ReactElement {
  const navigate = useNavigate()
  const open = (): void => {
    void navigate(`/checklists/${item.id}`)
  }
  return (
    <RecordMenuTile
      menu={bindMenu(checklistMenu, item, { onLaunch })}
      buttonClassName="absolute top-4 right-4"
    >
      <Card
        {...clickableProps(open)}
        // The title is always first and the button pinned to the bottom: titles line up across a row whether a
        // card has a description or not.
        className="group tile h-full min-h-47.5 gap-0 p-5"
      >
        <div className="min-w-0">
          <div className="flex min-w-0 items-start gap-1.5 pr-7">
            <CardTitle
              title={item.title}
              className="font-display line-clamp-2 min-w-0 text-stat-sm leading-tight font-normal"
            >
              {item.title}
            </CardTitle>
            <FavoriteMark entity={{ type: 'checklist', id: item.id }} className="mt-1.5" />
          </div>
          {/* Three lines: two left the cards half empty; the card grows with them and «Запустити» stays at the bottom. */}
          {item.description && (
            <p className="mt-1 line-clamp-3 text-caption text-muted-foreground">
              {mdPreview(item.description)}
            </p>
          )}
          <TagList tags={item.tags} className="mt-2" />
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          {/* An empty template would launch a «0 з 0» run: lead straight to the add field instead. */}
          <Button
            variant="subtle"
            size="sm"
            onClick={(e) => {
              e.stopPropagation()
              if (item.total === 0) void navigate(`/checklists/${item.id}?add=1`)
              else onLaunch()
            }}
          >
            {item.total === 0 ? (
              <>
                <Plus /> Додати пункти
              </>
            ) : (
              <>
                <Rocket /> Запустити
              </>
            )}
          </Button>
          {item.total > 0 && (
            <span className="shrink-0 text-meta text-muted-foreground tabular-nums">
              {item.total} {plural(item.total, ['пункт', 'пункти', 'пунктів'])}
            </span>
          )}
        </div>
      </Card>
    </RecordMenuTile>
  )
}
