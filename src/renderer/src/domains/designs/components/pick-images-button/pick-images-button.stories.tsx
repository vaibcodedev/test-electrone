import type { Meta, StoryObj } from '@storybook/react-vite'
import { PickImagesButton } from './'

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
/** The other ways to add, said on hover (the gallery's header has no subtitle once it holds designs). */
export const WithHint: Story = {
  args: {
    variant: 'lime',
    hint: 'Або перетягніть картинки у вікно чи вставте скриншот через Ctrl+V'
  }
}
