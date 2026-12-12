import { hostOf } from '@shared/url'

/** A vacancy page the extension saved before: the popup says so, and nothing new is created. */
export function existingVacancy(a: { id: string; title: string }): {
  type: 'application'
  id: string
  title: string
  existing: true
  warning: string
} {
  return {
    type: 'application',
    id: a.id,
    title: a.title,
    existing: true,
    warning: 'Ця вакансія вже є у Vault — нову не створено.'
  }
}

/** The job board a vacancy page belongs to (the same host); none when the address has no host — two unparsable
 *  addresses must not «match» each other. */
export async function boardOfPage(
  boards: () => Promise<{ id: string; url?: string | null }[]>,
  url: string
): Promise<{ id: string } | undefined> {
  const host = hostOf(url)
  return host ? (await boards()).find((b) => b.url && hostOf(b.url) === host) : undefined
}
