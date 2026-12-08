import type { Outside } from '@main/core/outside'

/** The world outside the app as unit tests see it: nothing opens. */
export const noOutside: Outside = {
  openExternal: async () => undefined,
  openPath: async () => '',
  showItemInFolder: () => undefined,
  openChromeExtensions: async () => true,
  runDetached: () => undefined
}
