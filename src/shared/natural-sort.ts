/**
 * Natural Ukrainian order for names the person types (folders, topics, task types): «Папка 2» before
 * «Папка 10», case and accents ignored. Plain `localeCompare` put «Папка 1, 10, 11, 2».
 */
const collator = new Intl.Collator('uk', { numeric: true, sensitivity: 'base' })

export const naturalCompare = (a: string, b: string): number => collator.compare(a, b)
