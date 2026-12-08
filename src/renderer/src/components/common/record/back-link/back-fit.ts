import { createContext } from 'react'

/**
 * How much of the way back fits its record header (RecordActions measures it): `full` — «← Проєкти › Клієнт» (a long
 * parent name cut with «…»), `label` — no room for the parent record: «← Проєкти», `icon` — only the arrow, the name
 * in its tooltip and read aloud. Outside a RecordActions row the link is always full.
 */
export type BackFit = 'full' | 'label' | 'icon'

export const BackFitContext = createContext<BackFit>('full')
