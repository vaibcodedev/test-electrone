import type { NavHub } from '@/app/navigation'
import type { presenceProps } from '@/hooks/ui/use-presence-list'

export interface HubProps {
  /** The hub with its shown items only (useNavVisibility). */
  hub: NavHub
  pathname: string
}

export const hubItemKey = (item: NavHub['items'][number]): string => item.path

/** The hub's `<li>` folds away when the hub is hidden in «Налаштування → Меню» (usePresenceList). */
export type HubGroupProps = HubProps & { presence?: ReturnType<typeof presenceProps> }

/** The page of a freelance platform under the «Фриланс» hub. */
export const platformPath = (id: string): string => `/freelance/p/${id}`
