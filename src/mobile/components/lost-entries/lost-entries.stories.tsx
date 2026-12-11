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

export const Some: Story = {}
