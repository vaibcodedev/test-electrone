import { templateVersions, type MessageTemplate } from '@shared/domain/freelance'

export type CopySource = Pick<MessageTemplate, 'id' | 'title' | 'body' | 'bodyName' | 'versions'>

/** Where the copy dialog starts: the asked version when it has text, else the first one that has. */
export function firstWithText(t: CopySource, preferred = 0): number {
  const all = templateVersions(t)
  if (all[preferred]?.body.trim()) return preferred
  return Math.max(
    0,
    all.findIndex((v) => v.body.trim())
  )
}
