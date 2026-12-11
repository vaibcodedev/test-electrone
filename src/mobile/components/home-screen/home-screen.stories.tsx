import type { Meta, StoryObj } from '@storybook/react-vite'
import { SAMPLE_SECTIONS, SAMPLE_SNAPSHOT } from '../../model/story-samples'
import { HomeScreen } from './home-screen'

const nothing = (): void => undefined

const meta = {
  title: 'Mobile/HomeScreen',
  component: HomeScreen,
  args: {
    state: { snapshot: null, syncing: false, error: null },
    sections: [],
    query: '',
    onQuery: nothing,
    onRefresh: nothing,
    onDisconnect: nothing
  }
} satisfies Meta<typeof HomeScreen>

export default meta
type Story = StoryObj<typeof meta>

export const NothingPublished: Story = {}

export const Loading: Story = {
  args: { state: { snapshot: null, syncing: true, error: null } }
}

export const Ready: Story = {
  args: {
    state: { snapshot: SAMPLE_SNAPSHOT, syncing: false, error: null },
    sections: SAMPLE_SECTIONS
  }
}

export const Waiting: Story = {
  args: {
    state: { snapshot: SAMPLE_SNAPSHOT, syncing: false, error: null },
    sections: SAMPLE_SECTIONS,
    waiting: 2,
    outbox: {
      problem: 'offline',
      notice: { text: 'Додано у Vault: Нова ідея «Плагін для Shopify»', refused: false }
    }
  }
}
