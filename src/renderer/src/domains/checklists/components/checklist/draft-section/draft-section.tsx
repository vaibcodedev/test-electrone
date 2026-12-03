import type { ReactElement } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AddItem } from '../../add-item'
import { SectionTitle } from '../../section-title'

/** A section added in edit mode that has no items yet: renamable, removable, with its add field. */
export function DraftSection({
  checklistId,
  name,
  onRename,
  onRemove
}: {
  checklistId: string
  name: string
  /** An empty name or one taken by another section changes nothing. */
  onRename: (next: string) => void
  onRemove: () => void
}): ReactElement {
  return (
    <section data-edit-only className="mt-7">
      <div className="mb-1.5 flex items-center justify-between px-2">
        {/* Renamable like any section; an empty name or one taken by another section changes nothing. */}
        <SectionTitle section={name} onRename={onRename} />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Прибрати розділ ${name}`}
          onClick={onRemove}
        >
          <X />
        </Button>
      </div>
      <AddItem checklistId={checklistId} section={name} />
    </section>
  )
}
