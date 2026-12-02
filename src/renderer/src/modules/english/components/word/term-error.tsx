import type { ReactElement } from 'react'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { FieldError } from '@/components/ui/field'

/** The term is required: an emptied one isn't saved (the rest of the form still is) and says so while editing. */
export function TermError({ id, empty }: { id: string; empty: boolean }): ReactElement | null {
  const readOnly = useReadOnly()
  if (!empty || readOnly) return null
  return (
    <FieldError id={id} className="text-caption">
      Введіть слово або фразу
    </FieldError>
  )
}
