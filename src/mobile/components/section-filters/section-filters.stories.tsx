import type { Meta, StoryObj } from '@storybook/react-vite'
import { SectionFilters } from './section-filters'

const meta = {
  title: 'Mobile/SectionFilters',
  component: SectionFilters,
  args: {
    search: '',
    placeholder: 'Пошук ідей',
    onSet: () => undefined,
    onSearch: () => undefined,
    controls: [
      {
        kind: 'chips',
        id: 'status',
        allLabel: 'Усі',
        value: undefined,
        options: [
          { value: 'inbox', label: 'Вхідні', count: 12 },
          { value: 'in_progress', label: 'У роботі', count: 3 },
          { value: 'done', label: 'Зроблено', count: 7 }
        ]
      },
      { kind: 'favorite', id: 'favorite', value: false },
      {
        kind: 'pick',
        id: 'tag',
        icon: 'tag',
        placeholder: 'Мітка',
        resetLabel: 'Скинути мітку',
        value: undefined,
        groups: [
          {
            options: [
              { value: 'shopify', label: 'shopify', count: 4 },
              { value: 'seo', label: 'seo', count: 2 }
            ]
          }
        ]
      }
    ]
  }
} satisfies Meta<typeof SectionFilters>

export default meta
type Story = StoryObj<typeof meta>

export const Ideas: Story = {}

/** Доходи й витрати: the month only, no search. */
export const Month: Story = {
  args: {
    placeholder: undefined,
    controls: [{ kind: 'month', id: 'month', value: '2026-11', months: ['2026-12', '2026-11'] }]
  }
}
