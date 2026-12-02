import type { ClaudeItem } from '@shared/domain/claude'
import { ENTITY_BASE, SAMPLE_TAGS } from '@/lib/storybook/sample-data'

export const CLAUDE_PROMPT: ClaudeItem = {
  ...ENTITY_BASE,
  id: 'c1',
  kind: 'prompt',
  title: 'Рев’ю дифу перед комітом',
  summary: 'Шукає помилки та порушення правил проєкту у поточному дифі',
  content:
    'Переглянь дифф і знайди помилки, гонки та порушення правил проєкту. Відповідай коротко.',
  url: '',
  works: true,
  copyCount: 12,
  tags: SAMPLE_TAGS.slice(0, 2)
}

export const CLAUDE_SKILL: ClaudeItem = {
  ...CLAUDE_PROMPT,
  id: 'c2',
  kind: 'skill',
  title: 'shadcn',
  summary: 'Додає й стилізує компоненти shadcn',
  content: '## Коли використовувати\n\nПри будь-якій роботі з компонентами інтерфейсу.',
  works: false,
  copyCount: 0,
  url: 'https://ui.shadcn.com'
}

export const CLAUDE_EMPTY: ClaudeItem = {
  ...CLAUDE_PROMPT,
  id: 'c3',
  kind: 'note',
  title: 'Порожній запис',
  summary: '',
  content: '',
  works: false,
  copyCount: 0,
  tags: []
}

export const CLAUDE_LONG: ClaudeItem = {
  ...CLAUDE_PROMPT,
  id: 'c4',
  kind: 'plugin',
  title: 'Дуже довга назва плагіна, яка не вміщується в один рядок списку й обрізається',
  summary: 'Дуже довгий опис, що займає кілька рядків і обрізається після другого. '.repeat(3),
  tags: SAMPLE_TAGS
}
