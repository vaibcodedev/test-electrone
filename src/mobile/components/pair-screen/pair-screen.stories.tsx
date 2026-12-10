import type { Meta, StoryObj } from '@storybook/react-vite'
import { PairScreen } from './pair-screen'

const meta = {
  title: 'Mobile/PairScreen',
  component: PairScreen,
  args: { notice: null, onPair: async (): Promise<string | null> => 'Це не код для телефона.' }
} satisfies Meta<typeof PairScreen>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
