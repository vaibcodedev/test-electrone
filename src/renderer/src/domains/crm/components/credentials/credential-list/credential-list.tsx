import type { ReactElement } from 'react'
import type { Credential } from '@shared/domain/credentials'
import { FoldButton } from '@/components/common/data/fold-button'
import { useFold } from '@/hooks/ui/use-fold'
import { CARDS_FIRST } from '../../../model/credential-view'
import { type CredentialOwner, type OwnerChoice } from '../../../model/types'
import { CredentialCard } from '../credential-card'

/**
 * A column of access cards, folded to the first six with «Показати ще N» / «Згорнути» under it (`useFold`: one view
 * transition, the page below moves once). `items` must be a stable array (memoised by the section).
 */
export function CredentialList({
  items,
  owner,
  owners
}: {
  items: readonly Credential[]
  owner: CredentialOwner
  owners?: OwnerChoice
}): ReactElement {
  const fold = useFold(items, CARDS_FIRST)
  return (
    <div className="flex flex-col gap-2">
      {fold.shown.map((c) => (
        <CredentialCard key={c.id} item={c} owner={owner} owners={owners} />
      ))}
      <FoldButton fold={fold} />
    </div>
  )
}
