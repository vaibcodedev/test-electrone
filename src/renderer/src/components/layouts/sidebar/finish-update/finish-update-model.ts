import { plural } from '@/lib/format/format'

/** The shared empty list for `usePresenceList` (a new `[]` every render would loop). */
export const NO_STEPS: readonly number[] = []

export const presenceKey = (): string => 'finish-update'

/** «Завершіть оновлення (2)». */
export const plateTitle = (pending: number): string => `Завершіть оновлення (${pending})`

/** «1 крок чекає на вас» / «2 кроки чекають на вас» under the title. */
export const plateHint = (pending: number): string =>
  `${pending} ${plural(pending, ['крок чекає', 'кроки чекають', 'кроків чекають'])} на вас`
