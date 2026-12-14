import { useEffect, useMemo, type ReactElement } from 'react'
import { gapCards, pickGapCard } from '@shared/english-gaps'
import { useNavigate } from 'react-router'
import { Plus } from 'lucide-react'
import { invalidateAll, useApi } from '@/api/query'
import { useHotkey } from '@/hooks/nav/use-hotkey'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { SegmentBar } from '@/components/common/data/segment-bar'
import { LoadError } from '@/components/common/feedback/load-error'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { Button } from '@/components/ui/button'
import { BackLink } from '@/components/common/record/back-link'
import { GapReviewCard } from '../components/review/gap-review-card'
import { GradeButtons } from '../components/review/grade-buttons'
import { PracticeMore } from '../components/review/practice-more'
import { ReviewCard } from '../components/review/review-card'
import { SessionSummary } from '../components/review/session-summary'
import { usePronounce } from '../hooks/use-pronounce'
import { useReviewSession } from '../hooks/use-review-session'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/** Focused flashcard session. Words graded «Не згадали» return at the end of the same session. */
export function ReviewPage(): ReactElement {
  const navigate = useNavigate()
  const { data: stats, error: statsError, refetch: refetchStats } = useApi('english', 'stats')
  const s = useReviewSession()
  const pronounce = usePronounce()
  const current = s.current
  // A rule shows one of its sentences; the answer count moves on after every grade, so they take turns.
  const gap = useMemo(
    () =>
      current?.kind === 'rule'
        ? pickGapCard(gapCards(current.example), current.repetitions + current.lapses)
        : undefined,
    [current]
  )
  // What 🔊 and R read: the word itself, or a rule's sentence once its gap is open (not before: it gives it away).
  const spoken = current ? (gap ? (s.revealed ? gap.sentence : '') : current.term) : ''
  const { autoplay, canSpeak, say } = pronounce
  useEffect(() => {
    if (autoplay && canSpeak && spoken) say(spoken)
  }, [autoplay, canSpeak, say, spoken, s.index])

  const exit = (): void => {
    invalidateAll()
    navigate('/english')
  }

  useHotkey('escape', exit)
  // useHotkey matches e.key for non-letter keys, so Space is ' '.
  useHotkey(' ', s.reveal, { enabled: !!s.current && !s.revealed })
  useHotkey('1', () => void s.grade(0), { enabled: s.revealed })
  useHotkey('2', () => void s.grade(1), { enabled: s.revealed })
  useHotkey('3', () => void s.grade(2), { enabled: s.revealed })
  useHotkey('4', () => void s.grade(3), { enabled: s.revealed })
  useHotkey('r', () => say(spoken), { enabled: canSpeak && !!spoken })
  const skeleton = useDelayedSkeleton(s.loading || !stats)

  // A failed load must not leave the skeleton on forever.
  if (s.error || (statsError && !stats))
    return (
      <LoadError
        title="Не вдалося завантажити тренування"
        onRetry={() => {
          if (s.error) s.retry()
          if (statsError) void refetchStats()
        }}
      />
    )
  if (skeleton || s.loading || !stats) return <PageSkeleton kind="focus" />

  const startExtra = (limit: number): void => void s.startExtra(limit)
  const more = (
    <PracticeMore
      onStart={startExtra}
      onMoreNew={(limit) => void s.startMoreNew(limit)}
      newCount={stats.today.newMore}
      onExit={exit}
    />
  )
  let body
  if (stats.total === 0) {
    body = (
      <EmptyState
        illustration="chat-bubble"
        title="Словник порожній"
        hint="Додайте перше слово — воно одразу потрапить у повторення."
        // The only action on this screen, so it is the lime one.
        action={
          <Button variant="lime" onClick={() => navigate('/english')}>
            <Plus /> Додати слово
          </Button>
        }
      />
    )
  } else if (s.total === 0) {
    body = (
      <div className="text-center">
        <div className="font-display text-title">На сьогодні все</div>
        <p className="mt-2 text-body text-muted-foreground">
          Слова повернуться, коли настане час повторення.
        </p>
        {more}
      </div>
    )
  } else if (s.finished) {
    body = (
      <div className="flex w-full max-w-lg animate-enter flex-col items-center text-center">
        <SessionSummary
          extra={s.extra}
          uniqueTotal={s.uniqueTotal}
          done={s.done}
          results={s.results}
        />
        {more}
      </div>
    )
  } else if (current) {
    body = (
      // Keyed by word: every next card enters with the same short motion.
      <div
        key={`${current.id}:${s.index}`}
        className="flex w-full max-w-2xl animate-enter flex-col gap-4"
      >
        {gap ? (
          <GapReviewCard
            rule={current}
            card={gap}
            revealed={s.revealed}
            onReveal={s.reveal}
            pronounce={pronounce}
          />
        ) : (
          <ReviewCard
            word={current}
            revealed={s.revealed}
            onReveal={s.reveal}
            pronounce={pronounce}
          />
        )}
        <GradeButtons
          revealed={s.revealed}
          busy={s.busy}
          rule={!!gap}
          onGrade={(g) => void s.grade(g)}
        />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col px-8 py-6">
      <div className="flex items-center gap-4">
        {/* The shared way back: its arrow on the content's edge, like every page of its own. */}
        <BackLink label="До словника" onClick={exit} className="shrink-0" />
        {s.total > 0 && (
          <div className="flex flex-1 items-center gap-3">
            <SegmentBar
              value={s.done}
              total={s.total}
              segments={Math.min(s.total, 12)}
              className="flex-1"
            />
            <span className="shrink-0 text-meta text-muted-foreground tabular-nums">
              Готово {s.done} з {s.total}
            </span>
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center">{body}</div>
    </div>
  )
}
