import type { Meta, StoryObj } from '@storybook/react-vite'
import { PinButtons } from './pin-buttons'

const meta = {
  title: 'Common/Record/PinButtons',
  component: PinButtons,
  args: { entity: { type: 'idea', id: 'i1' } }
} satisfies Meta<typeof PinButtons>

export default meta
type Story = StoryObj<typeof meta>

/** The pin state comes from main (the mock API answers empty), so both toggles show their off state. */
export const Playground: Story = {}
