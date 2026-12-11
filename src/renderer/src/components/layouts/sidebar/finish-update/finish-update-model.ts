import { plural } from '@/lib/format/format'

/** The shared empty list for `usePresenceList` (a new `[]` every render would loop). */
export const NO_STEPS: readonly number[] = []

export const presenceKey = (): string => 'finish-update'

/** «Завершіть оновлення (2)». */
export const plateTitle = (pending: number): string => `Завершіть оновлення (${pending})`

/** «Ще 1 крок» / «Ще 3 кроки» under the title. */
export const plateHint = (pending: number): string =>
  `Ще ${pending} ${plural(pending, ['крок', 'кроки', 'кроків'])} після оновлення`
