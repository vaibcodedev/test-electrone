import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { focusIfAble } from '@/lib/ui/focus'

export interface OptionalField {
  id: string
  /** The button's words: «Чому так». */
  label: string
  /** The record has a value here: the field shows at once. */
  filled: boolean
  content: ReactNode
}

/** The first thing to type into: an input, a textarea, a code or Markdown editor. */
const TYPEABLE =
  'input:not([type=hidden]):not(:disabled), textarea:not(:disabled), [contenteditable="true"]'

/**
 * Optional fields of a record that saves itself (`saveModel: 'auto'`): filled ones show in order, empty ones fold
 * into one row of «+ Чому так» buttons under them. A button opens its field and puts the caret in it; an opened
 * field stays while the record is open, even emptied again.
 */
export function OptionalFields({ fields }: { fields: readonly OptionalField[] }): ReactElement {
  const [opened, setOpened] = useState<readonly string[]>([])
  // The field just opened by its button: it takes the caret once its editor mounted (its own layout effect ran first).
  const focusNext = useRef<string | null>(null)
  const boxes = useRef(new Map<string, HTMLDivElement>())
  useEffect(() => {
    const id = focusNext.current
    if (!id) return
    focusNext.current = null
    focusIfAble(boxes.current.get(id)?.querySelector(TYPEABLE))
  }, [opened])
  const shown = fields.filter((f) => f.filled || opened.includes(f.id))
  const folded = fields.filter((f) => !f.filled && !opened.includes(f.id))
  return (
    <>
      {shown.map((f) => (
        <div
          key={f.id}
          ref={(el) => {
            if (el) boxes.current.set(f.id, el)
            else boxes.current.delete(f.id)
          }}
        >
          {f.content}
        </div>
      ))}
      {folded.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {folded.map((f) => (
            <Button
              key={f.id}
              variant="soft"
              size="sm"
              onClick={() => {
                focusNext.current = f.id
                setOpened((o) => [...o, f.id])
              }}
            >
              <Plus /> {f.label}
            </Button>
          ))}
        </div>
      )}
    </>
  )
}
