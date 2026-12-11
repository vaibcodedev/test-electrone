import type { Meta, StoryObj } from '@storybook/react-vite'
import { SAMPLE_OUTBOX } from '../../model/story-samples'
import { LostEntries } from './lost-entries'

const meta = {
  title: 'Mobile/LostEntries',
  component: LostEntries,
  args: { entries: SAMPLE_OUTBOX, onForget: (): void => undefined }
} satisfies Meta<typeof LostEntries>

export default meta
type Story = StoryObj<typeof meta>

/** After «Відключити»: the sent one is listed apart, as most likely in Vault already. */
export const Some: Story = {}

/** Kept by another version of the app, shown on the home screen of a paired phone. */
export const Paired: Story = { args: { paired: true } }
