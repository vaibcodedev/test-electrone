import { useState, type ReactElement } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, MessageCircleQuestion } from 'lucide-react'
import type { QuestionCategory, QuestionGroup } from '@shared/domain/jobs'
import { useHotkey } from '@/hooks/nav/use-hotkey'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { SegmentBar } from '@/components/common/data/segment-bar'
import { CardSkeleton } from '@/components/common/feedback/card-skeleton'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'
import { BackLink } from '@/components/common/record/back-link'
import { Badge } from '@/components/ui/badge'
import { QuestionCategoryFilter } from '../components/questions/question-category'
import { usePracticeSession } from '../hooks/use-practice-session'
import { useGroupPresence } from '../hooks/use-group-presence'
import { PracticeAllDone } from '../components/practice/practice-all-done'
import { PracticeSummary } from '../components/practice/practice-summary'
import { PracticeCard } from '../components/practice/practice-card'

type Filter = { group: QuestionGroup | undefined; category: QuestionCategory | undefined }

/** Interview practice: say the answer out loud, reveal yours, grade. «Не вдалося» returns at the end of the session. */
export function PracticePage(): ReactElement {
  const [filter, setFilter] = useState<Filter>({ group: undefined, category: undefined })
  // A new filter starts a fresh session: remount instead of resetting every piece of state.
  return (
    <PracticeSessionView
      key={`${filter.group}:${filter.category}`}
      filter={filter}
      onFilter={setFilter}
    />
  )
}

function PracticeSessionView({
  filter,
  onFilter
}: {
  filter: Filter
  onFilter: (next: Filter) => void
}): ReactElement {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { group, category } = filter
  const s = usePracticeSession({ category, group, extraFirst: params.get('extra') === '1' })
  const skeleton = useDelayedSkeleton(s.loading)
  const filtered = !!(group || category)
  const present = useGroupPresence()

  const exit = (): void => void navigate('/jobs/questions')

  useHotkey('escape', exit)
  useHotkey(' ', s.reveal, { enabled: !!s.current && !s.revealed })
  useHotkey('1', () => s.grade(0), { enabled: s.revealed })
  useHotkey('2', () => s.grade(1), { enabled: s.revealed })
  useHotkey('3', () => s.grade(2), { enabled: s.revealed })
  useHotkey('4', () => s.grade(3), { enabled: s.revealed })

  return (
    <div className="flex h-full flex-col gap-4 px-8 py-6">
      <div className="flex items-center gap-4">
        {/* The shared way back: its arrow on the content's edge, like every page of its own. */}
        <BackLink label="До питань" onClick={exit} className="shrink-0" />
        {/* No empty bar and «0/0» over an empty state: the progress appears with the first card. */}
        {s.total > 0 && (
          <>
            <SegmentBar
              value={s.done}
              total={s.total}
              segments={Math.min(s.total, 12)}
              className="flex-1"
            />
            <span className="shrink-0 text-body text-muted-foreground tabular-nums">
              Питання {Math.min(s.done + (s.finished ? 0 : 1), s.total)} з {s.total}
            </span>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!(s.bankEmpty && !filtered) && (
          // Neutral: «Показати відповідь» is the focus screen's one accent.
          <QuestionCategoryFilter
            group={group}
            category={category}
            onChange={onFilter}
            present={present}
            tone="neutral"
          />
        )}
        {s.mode === 'extra' && (
          <Badge variant="info">Тренування наперед — розклад не зсувається</Badge>
        )}
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto">
        {skeleton ? (
          <SkeletonReveal>
            <CardSkeleton height={320} className="w-full max-w-3xl" />
          </SkeletonReveal>
        ) : s.queue?.length === 0 && s.bankEmpty ? (
          filtered ? (
            <EmptyState
              icon={MessageCircleQuestion}
              title="У цій категорії питань немає"
              hint="Виберіть іншу категорію або додайте нові питання."
              cta={{
                label: 'Усі питання',
                onClick: () => onFilter({ group: undefined, category: undefined })
              }}
            />
          ) : (
            <EmptyState
              illustration="chat"
              title="Питань поки немає"
              hint="Додайте питання зі співбесіди й свою відповідь — і тренуйтеся тут."
              cta={{ label: 'До списку питань', icon: ArrowLeft, onClick: exit }}
            />
          )
        ) : s.queue?.length === 0 ? (
          <PracticeAllDone busy={s.loadingExtra} onExtra={s.startExtra} onExit={exit} />
        ) : s.finished ? (
          <PracticeSummary
            uniqueTotal={s.uniqueTotal}
            done={s.done}
            results={s.results}
            busy={s.loadingExtra}
            onExtra={s.startExtra}
            onExit={exit}
          />
        ) : s.current ? (
          // Keyed by question: every next card enters with the same short motion.
          <PracticeCard
            key={`${s.current.id}:${s.index}`}
            question={s.current}
            revealed={s.revealed}
            onReveal={s.reveal}
            grading={s.grading}
            onGrade={s.grade}
          />
        ) : null}
      </div>
    </div>
  )
}
