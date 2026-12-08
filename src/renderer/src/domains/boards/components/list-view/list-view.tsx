import type { ReactElement } from 'react'
import { ListChecks } from 'lucide-react'
import type { BoardDetails } from '@shared/domain/boards'
import { TagList } from '@/components/common/record/tags'
import { SectionLabel } from '@/components/common/data/section-label'
import { cn } from '@/lib/utils'
import { clickableProps } from '@/lib/platform/clickable'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { Empty, EmptyDescription } from '@/components/ui/empty'
import { DueChip } from '../due-chip'
import { PRIORITY_LABEL } from '../../model/labels'
import { PRIORITY_DOT } from '@/lib/ui/priority'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { RecordMenu } from '@/components/common/record-menu'
import { cardMenu } from '../../model/card-menu'

/**
 * Cards as table rows (shadcn Table), grouped by column. Every group is its own table, so the widths are fixed
 * (table-fixed + a width per column): sized by content, the tags and dates of one group stood off those of the next.
 * A narrow page drops the checklist and then the tags column.
 */
export function ListView({
  details,
  onOpenCard
}: {
  details: BoardDetails
  onOpenCard: (id: string) => void
}): ReactElement {
  return (
    // pr-6 + the 8px scrollbar lane = the header's 32px: the rows end under «Редагувати».
    <div className="@container h-full overflow-y-auto pr-6 pb-8 pl-8">
      <div className="flex flex-col gap-6">
        {details.columns.map((col) => {
          const cards = details.cards
            .filter((c) => c.columnId === col.id)
            .sort((a, b) => a.position - b.position)
          return (
            <section key={col.id} className="flex flex-col gap-2">
              <SectionLabel
                action={
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {cards.length}
                  </span>
                }
              >
                <span className="text-body text-foreground">{col.title}</span>
              </SectionLabel>
              {cards.length === 0 ? (
                <Empty className="items-start rounded-2xl bg-surface p-3 md:p-3">
                  <EmptyDescription className="text-caption">Порожньо</EmptyDescription>
                </Empty>
              ) : (
                <div className="overflow-hidden rounded-2xl bg-surface">
                  <Table className="table-fixed">
                    <TableBody>
                      {cards.map((c) => (
                        // A table row can't hold a «⋯» beside it: right click (Shift+F10) only.
                        <RecordMenu
                          asChild
                          key={c.id}
                          def={cardMenu}
                          record={c}
                          ctx={{ onOpen: () => onOpenCard(c.id), columns: details.columns }}
                        >
                          <TableRow
                            {...clickableProps(() => onOpenCard(c.id))}
                            className="border-border hover:bg-(--tile-hover)"
                          >
                            <TableCell className="w-10 pl-4">
                              <span
                                title={PRIORITY_LABEL[c.priority]}
                                className={cn(
                                  'block size-2 rounded-full',
                                  PRIORITY_DOT[c.priority]
                                )}
                              />
                            </TableCell>
                            <TableCell
                              className={cn(
                                'text-body',
                                col.isDone && 'text-muted-foreground line-through'
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate">{c.title}</span>
                                <FavoriteMark entity={{ type: 'card', id: c.id }} />
                              </span>
                              {/* A narrow list (960 with the AI chat): the deadline goes under the title, not into a
                                  160px column that left the title «Картка: …». */}
                              {c.dueAt && (
                                <span className="mt-1 flex no-underline @md:hidden">
                                  <DueChip dueAt={c.dueAt} done={col.isDone} />
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="hidden w-52 @2xl:table-cell">
                              <TagList tags={c.tags} max={2} className="flex-nowrap" />
                            </TableCell>
                            <TableCell className="hidden w-20 text-meta text-muted-foreground tabular-nums @lg:table-cell">
                              {c.checklistTotal > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <ListChecks className="size-3" /> {c.checklistDone}/
                                  {c.checklistTotal}
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="hidden w-40 pr-4 text-right @md:table-cell">
                              {c.dueAt && <DueChip dueAt={c.dueAt} done={col.isDone} />}
                            </TableCell>
                          </TableRow>
                        </RecordMenu>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
