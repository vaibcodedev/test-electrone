import type { Meta, StoryObj } from '@storybook/react-vite'
import { PaperPanel } from './paper-panel'

const meta = {
  title: 'Mobile/PaperPanel',
  component: PaperPanel,
  args: { children: <p className="text-body">Вміст екрана на паперовій панелі.</p> }
} satisfies Meta<typeof PaperPanel>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
