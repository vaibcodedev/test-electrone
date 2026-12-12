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
