import type { Meta, StoryObj } from '@storybook/react-vite'
import type { OutboxEntry } from '@shared/domain/phone'
import { SAMPLE_OUTBOX } from '../../model/story-samples'
import { LostGroup } from './lost-group'

const meta = {
  title: 'Mobile/LostGroup',
  component: LostGroup,
  args: {
    id: 'lost-story',
    title: 'Могли не дійти до Vault',
    hint: 'Перевірте їх на комп’ютері й за потреби додайте.',
    entries: SAMPLE_OUTBOX
  }
} satisfies Meta<typeof LostGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Some: Story = {}

/** Made by another version of the app: an operation this one does not know still shows and copies. */
export const Unknown: Story = {
  args: {
    entries: [
      {
        id: 'x1',
        op: { type: 'future.create', title: 'З новішої версії' } as unknown as OutboxEntry['op'],
        createdAt: 0,
        state: 'queued',
        message: null
      }
    ]
  }
}
