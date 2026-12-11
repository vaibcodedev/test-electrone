import type { Meta, StoryObj } from '@storybook/react-vite'
import { PhoneController } from '../../lib/controller'
import { MemoryPhoneStorage } from '../../lib/memory-storage'
import { App } from './app'

const controller = new PhoneController(
  new MemoryPhoneStorage(),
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
