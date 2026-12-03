import type { ReactElement, ReactNode } from 'react'
import { ALWAYS_EDIT, DetailModeContext } from '../detail-mode-model'

/**
 * Dialogs, sheets and popovers are separate forms: React context passes through their portal,
 * so without this a dialog opened from a record in view mode would get read-only inputs.
 */
export function EditableScope({ children }: { children: ReactNode }): ReactElement {
  return <DetailModeContext.Provider value={ALWAYS_EDIT}>{children}</DetailModeContext.Provider>
}
