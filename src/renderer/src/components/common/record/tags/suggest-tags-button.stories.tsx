import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import type { TagSuggestionsState } from '@/hooks/record/use-tag-suggestions'
import { SuggestTagsButton } from './suggest-tags-button'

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
  title: 'Common/Record/SuggestTagsButton',
  component: SuggestTagsButton,
  args: { state: STATE }
} satisfies Meta<typeof SuggestTagsButton>

export default meta
type Story = StoryObj<typeof meta>

export const Idle: Story = {}
export const Pending: Story = { args: { state: { ...STATE, pending: true } } }
/** AI is not set up: the button is not drawn. */
export const Unavailable: Story = { args: { state: { ...STATE, available: false } } }
