import type { ReactElement } from 'react'
import type { InterviewQuestion } from '@shared/domain/jobs'
import { ListItem } from '@/components/common/data/list-item'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { bindMenu } from '@/components/common/record-menu'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { LANG_LABEL, QUESTION_CATEGORY_LABEL } from '../../../model/labels'
import { questionMenu } from '../../../model/menu'
import { isFresh } from '../../../model/review'

/**
 * A question in the bank's list: the question (two lines), «без відповіді» / «повторити», one meta line — only what the
 * filter doesn't already say (topic, the category without a filter, a non-default language). A click on the open one
 * closes it.
 */
export function QuestionRow({
  question: q,
  active,
  now,
  showCategory,
  onOpen
}: {
  question: InterviewQuestion
  active: boolean
  /** The page's «now» (fixed while it is shown): what is due to practise. */
  now: number
  showCategory: boolean
  onOpen: (id: string | null) => void
}): ReactElement {
  // A never-practised question isn't «due»: the badge would sit on almost every row.
  const isDue = q.dueAt <= now && !isFresh(q)
  const meta = [
    q.topic,
    showCategory ? QUESTION_CATEGORY_LABEL[q.category] : '',
    q.lang !== 'uk' ? LANG_LABEL[q.lang] : ''
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <ListItem
      active={active}
      onClick={() => onOpen(active ? null : q.id)}
      menu={bindMenu(questionMenu, q, { onOpen: () => onOpen(q.id) })}
    >
      <div className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-1.5">
          <div className="line-clamp-2 min-w-0 text-body font-medium">{q.question}</div>
          <FavoriteMark entity={{ type: 'question', id: q.id }} onInk={active} className="mt-0.5" />
        </div>
        {(!q.answer.trim() || isDue) && (
          <div className="flex shrink-0 gap-1">
            {/* On the ink row the badges take the TagList tint (docs/design-system.md → Метки). */}
            {!q.answer.trim() && (
              <Badge
                variant={active ? 'ink' : 'warn'}
                className={cn(active && 'bg-ink-foreground/12')}
              >
                без відповіді
              </Badge>
            )}
            {isDue && (
              <Badge
                variant={active ? 'ink' : 'info'}
                className={cn(active && 'bg-ink-foreground/12')}
              >
                повторити
              </Badge>
            )}
          </div>
        )}
      </div>
      {meta && (
        <div
          className={cn(
            'mt-1 truncate text-meta',
            active ? 'text-ink-muted' : 'text-muted-foreground'
          )}
        >
          {meta}
        </div>
      )}
    </ListItem>
  )
}
