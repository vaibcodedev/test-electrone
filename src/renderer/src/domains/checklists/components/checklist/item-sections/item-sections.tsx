import type { ReactElement } from 'react'
import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { ChecklistItem } from '@shared/domain/checklists'
import type { useChecklistOrder } from '../../../hooks/use-checklist-order'
import { NO_SECTION } from '../../../model/checklist'
import { ItemRow } from '../../item-row'
import { AddItem } from '../../add-item'
import { SectionTitle } from '../../section-title'
import { SORTABLE_LIST } from '@/lib/motion/motion'

/** The items by section, sortable across sections; a run counts what is done in each. */
export function ItemSections({
  checklistId,
  order: { items, groups, sensors, onDragEnd },
  isRun
}: {
  checklistId: string
  order: ReturnType<typeof useChecklistOrder>
  isRun: boolean
}): ReactElement {
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      modifiers={SORTABLE_LIST}
    >
      <SortableContext
        items={items.map((i: ChecklistItem) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="mt-8 flex flex-col gap-7">
          {groups.map(([section, list]) => (
            <section key={section || NO_SECTION}>
              {/* Title → first item reads like a record's Section title → content (docs/design-system.md §8, S):
                  no padding under the title, the rows hang by their own padding (py-2). */}
              <div className="mb-2 flex items-baseline justify-between pt-2 pr-2">
                <SectionTitle className="pr-1 pl-0" section={section} items={list} />
                {isRun && (
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {list.filter((i) => i.done).length} з {list.length}
                  </span>
                )}
              </div>
              <ul className="-mt-2 flex flex-col">
                {list.map((item) => (
                  <ItemRow key={item.id} item={item} isRun={isRun} />
                ))}
              </ul>
              <AddItem checklistId={checklistId} section={section} />
            </section>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
