/** What the screens may do with adding: given by the paired screens, read where a tick or «Прибрати» lives. */
import { createContext, useContext } from 'react'
import type { PhoneSection } from '@shared/domain/phone'
import type { TickTarget } from '../model/types'

export interface AddActions {
  /** Vault takes additions in this section (the snapshot's inbox lists it). */
  can: (section: PhoneSection) => boolean
  tick: (target: TickTarget, item: string, done: boolean) => void
  /** Removes a refused entry. */
  dismiss: (id: string) => void
}

export const AddContext = createContext<AddActions | null>(null)

export const useAdd = (): AddActions | null => useContext(AddContext)
