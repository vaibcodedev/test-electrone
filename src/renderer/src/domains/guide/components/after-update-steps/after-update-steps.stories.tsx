import type { Meta, StoryObj } from '@storybook/react-vite'
import { AFTER_UPDATE_DONE, AFTER_UPDATE_STEPS } from '../../guide.fixtures'
import { AfterUpdateSteps } from './'

const meta = {
  title: 'Domains/Guide/AfterUpdateSteps',
  component: AfterUpdateSteps,
  args: { actions: AFTER_UPDATE_STEPS, onGo: () => undefined }
} satisfies Meta<typeof AfterUpdateSteps>

export default meta
type Story = StoryObj<typeof meta>

/** A token to paste (a button to the card), the extension waits to be opened. */
export const NeedsYou: Story = {}
/** Vault works on the storage itself; the extension is ticked. */
export const ByItself: Story = { args: { actions: AFTER_UPDATE_DONE } }
