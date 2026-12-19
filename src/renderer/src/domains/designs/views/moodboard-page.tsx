import { useCallback, useMemo, type ReactElement } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, LayoutGrid } from 'lucide-react'
import { useInPlaceApi } from '@/api/query'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { PageSkeleton } from '@/components/common/feedback/page-skeleton'
import { useOpenParam } from '@/components/common/record/use-open-param'
import { DesignDialog } from '../components/design-dialog'
import { MoodboardBoard } from './moodboard-board'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'

/** Stable empty order of designs (a fresh `[]` per render would draw the dialog's arrows again). */
const NO_IDS: string[] = []

export function MoodboardPage(): ReactElement {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const record = useInPlaceApi('moodboards', 'details', id)
  const { data, isLoading } = record
  const skeleton = useDelayedSkeleton(isLoading)
  // A design opens over the board (the gallery's dialog), ?open= like everywhere; the board stays underneath and is
  // not drawn again (memo, its callbacks are the same functions).
  const [openDesign, setOpenDesign] = useOpenParam()
  const ids = useMemo(() => data?.designs.map((d) => d.id) ?? NO_IDS, [data])
  const leave = useCallback((): void => void navigate('/designs'), [navigate])
  if (record.failed)
    return <LoadError title="Не вдалося завантажити добірку" onRetry={record.retry} />
  if (skeleton) return <PageSkeleton kind="detail" />
  if (!data)
    return (
      <EmptyState
        icon={LayoutGrid}
        title="Добірку не знайдено"
        hint="Можливо, вона в кошику."
        cta={{ label: 'До дизайнів', icon: ArrowLeft, onClick: () => navigate('/designs') }}
      />
    )
  return (
    <>
      <MoodboardBoard key={data.id} board={data} onOpenDesign={setOpenDesign} onLeave={leave} />
      <DesignDialog
        id={openDesign}
        ids={ids}
        onOpen={setOpenDesign}
        onClose={() => setOpenDesign(null)}
      />
    </>
  )
}
