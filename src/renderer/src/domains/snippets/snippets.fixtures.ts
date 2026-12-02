import type { Snippet } from '@shared/domain/snippets'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

export const SNIPPET: Snippet = {
  ...ENTITY_BASE,
  id: 'sn1',
  title: 'Debounce-хук',
  description: 'Затримує швидко змінюване значення, щоб не смикати запит на кожну літеру',
  code: `import { useEffect, useState } from 'react'

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return debounced
}`,
  language: 'typescript',
  copyCount: 7,
  tags: SAMPLE_TAGS.slice(0, 2)
}

export const SNIPPET_EMPTY: Snippet = {
  ...SNIPPET,
  id: 'sn2',
  title: 'Чернетка',
  description: '',
  code: '',
  language: 'text',
  copyCount: 0,
  tags: []
}

export const SNIPPET_LONG: Snippet = {
  ...SNIPPET,
  id: 'sn3',
  title: 'Дуже довга назва сніпета, що не вміщується в один рядок картки й має обрізатися',
  description:
    'Дуже довгий опис, який займає більше одного рядка і мусить бути обрізаний трикрапкою, не ламаючи сітку',
  code: Array.from({ length: 30 }, (_, i) => `const value${i} = compute(${i})`).join('\n'),
  language: 'javascript',
  copyCount: 0,
  tags: SAMPLE_TAGS
}
