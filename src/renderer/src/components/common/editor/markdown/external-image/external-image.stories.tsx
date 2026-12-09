import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExternalImage } from './external-image'

const meta = {
  title: 'Common/Editor/ExternalImage',
  component: ExternalImage,
  args: { src: 'https://example.com/schema.png', alt: 'схема' }
} satisfies Meta<typeof ExternalImage>

export default meta
type Story = StoryObj<typeof meta>

/** A picture from the internet in the person's own text: a placeholder, the image loads on click. */
export const Web: Story = {}
/** Without a description. */
export const Unnamed: Story = { args: { alt: '' } }
