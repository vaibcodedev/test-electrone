import type { UpdateStatus } from '@shared/domain/system'

/** The states the plate is drawn for; every other state draws nothing. */
export type ShownUpdate = Extract<UpdateStatus, { state: 'downloading' | 'ready' | 'available' }>

/** The shared empty list for `usePresenceList` (a new `[]` every render would loop). */
export const NO_UPDATE: readonly ShownUpdate[] = []

export const presenceKey = (): string => 'update'

export const isShownUpdate = (s: UpdateStatus | undefined): s is ShownUpdate =>
  s?.state === 'downloading' || s?.state === 'ready' || s?.state === 'available'

/** The version of a state that has one (`downloading` has only a percent). */
export const versionOf = (s: ShownUpdate): string => (s.state === 'downloading' ? '' : s.version)
