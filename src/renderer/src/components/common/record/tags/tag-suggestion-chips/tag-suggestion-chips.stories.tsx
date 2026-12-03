import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import type { TagSuggestionsState } from '@/hooks/record/use-tag-suggestions'
import { TagSuggestionChips } from './tag-suggestion-chips'

const noop = (): void => undefined
const STATE: TagSuggestionsState = {
  available: true,
  pending: false,
  suggestions: [
    { name: 'Дизайн', color: PALETTE[3], tagId: 't2' },
    { name: 'Нова мітка', color: null, tagId: null }
  ],
  error: null,
  ask: noop,
  add: noop,
  dismiss: noop,
  consent: { open: false, setOpen: noop, provider: 'Claude', privacy: '', confirm: noop }
}

const meta = {
  title: 'Common/Record/TagSuggestionChips',
  component: TagSuggestionChips,
  args: { state: STATE }
} satisfies Meta<typeof TagSuggestionChips>

export default meta
type Story = StoryObj<typeof meta>

export const Suggestions: Story = {}
export const WithError: Story = {
  args: {
    state: { ...STATE, suggestions: [], error: 'Не вдалося отримати підказки. Спробуйте ще раз.' }
  }
}
export const ConsentDialog: Story = {
  args: { state: { ...STATE, suggestions: [], consent: { ...STATE.consent, open: true } } }
}
