import type { ReactElement } from 'react'
import { BookmarkPlus, BookOpen, Check } from 'lucide-react'
import type { Bookmark, BookmarkPatch } from '@shared/domain/bookmarks'
import { Button } from '@/components/ui/button'
import { useReadOnly } from '@/components/common/record/detail-mode-model'

/**
 * The next reading step in one click while reading (a quick status change, DS §8): a plain link — «Додати до
 * читання», then «Почати читати», «Прочитано». Not while editing: there the «У читанні» switch and the «Статус»
 * segment set the same values, and on a fresh draft it pushed in front of «Скасувати / Зберегти».
 */
export function NextStepButton({
  item,
  onSave
}: {
  item: Pick<Bookmark, 'status' | 'reading'>
  onSave: (patch: BookmarkPatch) => void
}): ReactElement | null {
  const readOnly = useReadOnly()
  if (!readOnly) return null
  if (!item.reading)
    return (
      <Button variant="soft" size="sm" onClick={() => onSave({ reading: true })}>
        <BookmarkPlus /> Додати до читання
      </Button>
    )
  if (item.status === 'queue')
    return (
      <Button variant="soft" size="sm" onClick={() => onSave({ status: 'in_progress' })}>
        <BookOpen /> Почати читати
      </Button>
    )
  if (item.status === 'in_progress')
    return (
      <Button variant="soft" size="sm" onClick={() => onSave({ status: 'done' })}>
        <Check /> Прочитано
      </Button>
    )
  return null
}
