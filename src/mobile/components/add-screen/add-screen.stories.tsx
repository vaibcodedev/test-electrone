import type { Meta, StoryObj } from '@storybook/react-vite'
import { SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { AddScreen } from './add-screen'

const meta = {
  title: 'Mobile/AddScreen',
  component: AddScreen,
  args: {
    section: 'ideas',
    op: 'idea.create',
    snapshot: SAMPLE_SNAPSHOT,
    onSubmit: async (): Promise<void> => undefined
  }
} satisfies Meta<typeof AddScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Idea: Story = {}

export const ClientOrProject: Story = { args: { section: 'clients', op: 'client.create' } }

export const OlderVault: Story = {
  args: { snapshot: { ...SAMPLE_SNAPSHOT, inbox: undefined } }
}
