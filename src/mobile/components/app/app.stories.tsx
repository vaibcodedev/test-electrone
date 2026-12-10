import type { Meta, StoryObj } from '@storybook/react-vite'
import { PhoneController } from '../../lib/controller'
import { App } from './app'

const empty = async (): Promise<null> => null
const nothing = async (): Promise<void> => undefined

const controller = new PhoneController(
  { pairing: empty, copy: empty, savePairing: nothing, saveCopy: nothing, wipe: nothing },
  async () => ({ status: 404, text: async () => '' }),
  'https://vault-phone.example.workers.dev'
)
void controller.start()

const meta = {
  title: 'Mobile/App',
  component: App,
  args: { controller }
} satisfies Meta<typeof App>

export default meta
type Story = StoryObj<typeof meta>

export const Unpaired: Story = {}
