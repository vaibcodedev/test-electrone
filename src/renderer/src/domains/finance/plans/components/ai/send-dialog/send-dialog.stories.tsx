import type { Meta, StoryObj } from '@storybook/react-vite'
import { SendDialog } from './send-dialog'

const preview = {
  id: 'req1',
  provider: 'Google Gemini',
  privacy: 'Запити можуть використовуватися для покращення моделей.',
  local: false,
  system: 'Ти допомагаєш пояснити розрахунок фінплану. Не вигадуй цифр.',
  prompt:
    'План: «Ціль 120 000 ₴ до серпня». Щомісяця потрібно ≈ 15 000 ₴. Вільних грошей ≈ 21 000 ₴.'
}

const meta = {
  title: 'Domains/Finance/Plans/SendDialog',
  component: SendDialog,
  args: {
    title: 'Що буде надіслано',
    purpose: 'Модель пояснить розрахунок словами.',
    request: { open: true, preview, sending: false, error: null },
    onSend: () => undefined,
    onClose: () => undefined
  }
} satisfies Meta<typeof SendDialog>

export default meta
type Story = StoryObj<typeof meta>

export const Preview: Story = {}
export const Sending: Story = {
  args: { request: { open: true, preview, sending: true, error: null } }
}
export const Local: Story = {
  args: {
    request: {
      open: true,
      preview: { ...preview, local: true, privacy: '' },
      sending: false,
      error: null
    }
  }
}
export const Failed: Story = {
  args: {
    request: {
      open: true,
      preview,
      sending: false,
      error: 'Не вдалося отримати відповідь від моделі.'
    }
  }
}
