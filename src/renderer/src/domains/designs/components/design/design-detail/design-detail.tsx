import type { ReactElement, RefObject } from 'react'
import { useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import type { DetailMode } from '@/components/common/record/detail-mode-model'
import type { DesignNav } from '../../../model/types'
import { DesignEditor } from '../design-editor'

export function DesignDetail({
  id,
  onClose,
  modeRef,
  nav
}: {
  id: string
  onClose: () => void
  modeRef?: RefObject<DetailMode | null>
  nav?: DesignNav
}): ReactElement | null {
  const record = useInPlaceApi('designs', 'get', id)
  const { data } = record
  if (record.failed) return <RecordLoadError onRetry={record.retry} onClose={onClose} />
  if (!data) return null
  return <DesignEditor key={data.id} design={data} onClose={onClose} modeRef={modeRef} nav={nav} />
}
