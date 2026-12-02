import type { Meta, StoryObj } from '@storybook/react-vite'
import { PickImagesButton } from './pick-images-button'

const meta = {
  title: 'Domains/Designs/PickImagesButton',
  component: PickImagesButton,
  args: { onSources: () => undefined }
} satisfies Meta<typeof PickImagesButton>

export default meta
type Story = StoryObj<typeof meta>

export const Soft: Story = {}
export const Lime: Story = { args: { variant: 'lime', label: 'Завантажити дизайни' } }
export const Disabled: Story = { args: { disabled: true } }
