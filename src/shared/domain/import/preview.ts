/** Preview helpers of the import kinds. */

/** A line per record for the preview: `titles<{ title: string }>((r) => r.title)`. */
export const titles =
  <T>(pick: (item: T) => string) =>
  (data: unknown): string[] =>
    (data as T[]).map(pick)
