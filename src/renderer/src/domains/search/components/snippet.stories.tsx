import type { Meta, StoryObj } from '@storybook/react-vite'
import { Snippet } from './snippet'

const meta = {
  title: 'Domains/Search/Snippet',
  component: Snippet,
  args: { text: 'Перевірити \u0001debounce\u0002 в пошуку й \u0001міграції\u0002 перед релізом' }
} satisfies Meta<typeof Snippet>

export default meta
type Story = StoryObj<typeof meta>

/** Matches come wrapped in marker characters and are drawn as highlights. */
export const Default: Story = {}
export const NoMatch: Story = { args: { text: 'Текст без збігів' } }
