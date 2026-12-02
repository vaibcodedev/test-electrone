import type { UiComponent } from '@shared/domain/components'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

export const COMPONENT: UiComponent = {
  ...ENTITY_BASE,
  id: 'ui1',
  title: 'Кнопка з лічильником',
  description: 'Кнопка, що рахує кліки й показує число у бейджі.',
  code: `import { useState } from 'react'

export default function Counter() {
  const [n, setN] = useState(0)
  return (
    <button onClick={() => setN(n + 1)} style={{ padding: 12 }}>
      Кліків: {n}
    </button>
  )
}`,
  language: 'tsx',
  sourceUrl: 'https://ui.shadcn.com/docs/components/button',
  previewBg: 'light',
  coverPath: null,
  tags: SAMPLE_TAGS.slice(0, 2)
}

export const COMPONENT_EMPTY: UiComponent = {
  ...COMPONENT,
  id: 'ui2',
  title: 'Порожній компонент',
  description: '',
  code: '',
  sourceUrl: '',
  tags: []
}

export const COMPONENT_LONG: UiComponent = {
  ...COMPONENT,
  id: 'ui3',
  title: 'Дуже довга назва компонента, що не вміщується в один рядок плитки й обрізається',
  description: 'Дуже довгий опис компонента. '.repeat(20),
  previewBg: 'dark',
  tags: SAMPLE_TAGS
}
