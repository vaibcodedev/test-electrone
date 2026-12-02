import { type ReactElement, type ReactNode } from 'react'
import { useReadOnly } from '@/components/common/record/detail-mode-model'

/**
 * «Мова відповіді» / «Складність»: while reading — the same two columns as «Категорія / Тема» above, so the
 * values line up; while editing three segments don't fit half of a 38%-wide pane, so they wrap.
 * Inside DetailPane: QuestionDetail itself sits above the mode provider.
 */
export function LangDifficultyRow({ children }: { children: ReactNode }): ReactElement {
  const readOnly = useReadOnly()
  return (
    <div className={readOnly ? 'grid grid-cols-2 gap-4' : 'flex flex-wrap gap-x-6 gap-y-4'}>
      {children}
    </div>
  )
}
