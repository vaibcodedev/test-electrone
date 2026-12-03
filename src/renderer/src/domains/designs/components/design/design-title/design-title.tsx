import type { ReactElement } from 'react'
import type { Design } from '@shared/domain/designs'
import { InlineTitle } from '@/components/common/record/inline-title'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { designTitle } from '../../../model/labels'
import { DESIGN_LIMITS as LIMITS } from '../../../model/limits'

/** Reading, an untitled design is named the way its tile, search and pins name it (site or «Знімок …»). */
export function DesignTitle({
  design,
  value,
  onChange
}: {
  design: Design
  value: string
  onChange: (v: string) => void
}): ReactElement {
  const readOnly = useReadOnly()
  return (
    <InlineTitle
      value={value}
      onChange={onChange}
      placeholder={readOnly ? designTitle(design) : 'Назва або сайт'}
      maxLength={LIMITS.title}
    />
  )
}
