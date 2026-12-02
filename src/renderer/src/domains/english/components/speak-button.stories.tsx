import type { Meta, StoryObj } from '@storybook/react-vite'
import { PRONOUNCE, PRONOUNCE_NO_VOICE } from './english.fixtures'
import { SpeakButton } from './speak-button'

const meta = {
  title: 'Domains/English/SpeakButton',
  component: SpeakButton,
  args: { text: 'rollout', pronounce: PRONOUNCE }
} satisfies Meta<typeof SpeakButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Small: Story = { args: { size: 'icon-xs' } }
export const WithShortcut: Story = { args: { shortcut: 'S' } }
/** No English voice in the system: disabled, the reason in a tooltip. */
export const NoVoice: Story = { args: { pronounce: PRONOUNCE_NO_VOICE } }
export const EmptyText: Story = { args: { text: '' } }
