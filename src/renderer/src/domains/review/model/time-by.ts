/**
 * «Час за дошками й проєктами»: where a group opens (keys from main's groupTimeBy: `board:<id>`, `project:<id>`,
 * `devProject:<id>`, `checklists`, `other`). null — «Інше», nothing to open.
 */
export function timeByRoute(key: string): string | null {
  const [kind, id] = key.split(':')
  if (kind === 'board' && id) return `/boards/${id}`
  if (kind === 'project' && id) return `/projects/${id}`
  if (kind === 'devProject' && id) return `/dev?open=${id}`
  if (kind === 'checklists') return '/checklists?tab=runs'
  return null
}
