import type { ReactElement } from 'react'
import type { Credential } from '@shared/domain/credentials'
import { EditHintText } from '@/components/common/record/detail-mode'
import { cellsOf } from '../credential-cells'
import { CredentialPayment } from '../credential-payment'

/**
 * The open card under its main line: the fields as one table «поле → значення» on paper (`bg-card` inside the
 * surface card, 18 → `p-1` → 14), a copy beside every value, secrets as dots shown and copied on demand (cellsOf);
 * then the payment and the notes. Mounted only while the card is open: a shown secret and the 2FA code are gone the
 * moment it folds.
 */
export function CredentialBody({
  item,
  editing
}: {
  item: Credential
  editing: boolean
}): ReactElement {
  const cells = cellsOf(item)
  return (
    // The gap to the line above is inside the folding content (a gap on the root jumped at the end of the fold).
    <div className="flex flex-col gap-3 pt-3" data-credential-body>
      {cells.length > 0 ? (
        <dl
          aria-label={`Поля доступу «${item.label}»`}
          className="@container/fields flex flex-col rounded-xl bg-card p-1"
        >
          {cells}
        </dl>
      ) : (
        // Editing: the pencil is right above, so the hint only says what is missing.
        <p className="text-caption text-muted-foreground">
          Логін і пароль ще не додано.
          {!editing && (
            <>
              {' '}
              <EditHintText />
            </>
          )}
        </p>
      )}
      <CredentialPayment item={item} />
      {item.notes && (
        <p className="selectable text-caption whitespace-pre-line text-muted-foreground">
          {item.notes}
        </p>
      )}
    </div>
  )
}
