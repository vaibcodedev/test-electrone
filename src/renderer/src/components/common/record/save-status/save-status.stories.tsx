import type { Meta, StoryObj } from '@storybook/react-vite'
import { SaveStatus } from './'

const meta = {
  title: 'Common/Record/SaveStatus',
  component: SaveStatus,
  args: { state: { status: 'idle', savedAt: 0 }, onRevert: () => Promise.resolve(true) }
} satisfies Meta<typeof SaveStatus>

export default meta
type Story = StoryObj<typeof meta>

/** Opened, nothing typed yet. */
export const Idle: Story = {}
export const Saving: Story = { args: { state: { status: 'saving', savedAt: 0 } } }
/** Pressed, it offers «Повернути як було». */
export const Saved: Story = { args: { state: { status: 'saved', savedAt: Date.now() } } }
export const Invalid: Story = { args: { state: { status: 'invalid', savedAt: Date.now() } } }
export const Failed: Story = { args: { state: { status: 'failed', savedAt: Date.now() } } }
