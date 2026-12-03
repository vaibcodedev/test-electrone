import { useState, type ReactElement } from 'react'
import { type InterviewQuestion } from '@shared/domain/jobs'
import { fmtDay } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { isFresh } from '../../../model/review'

export function ReviewBadge({ question: q }: { question: InterviewQuestion }): ReactElement {
  const [now] = useState(() => Date.now())
  if (isFresh(q)) return <Badge variant="soft">Нове</Badge>
  // Due asks for action (info), it isn't a success (docs/design-system.md → Бейджи).
  if (q.dueAt <= now) return <Badge variant="info">Пора повторити</Badge>
  return <Badge variant="soft">Повторення {fmtDay(q.dueAt)}</Badge>
}
