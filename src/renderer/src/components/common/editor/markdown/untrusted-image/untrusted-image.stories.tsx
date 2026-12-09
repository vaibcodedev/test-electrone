import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { UntrustedImage } from './untrusted-image'

const meta = {
  title: 'Common/Editor/UntrustedImage',
  component: UntrustedImage,
  args: { src: 'https://example.com/schema.png', alt: 'схема' }
} satisfies Meta<typeof UntrustedImage>

export default meta
type Story = StoryObj<typeof meta>

/** A web picture: its description and host, nothing loads; a click asks before opening it in the browser. */
export const Web: Story = {
  render: (args): ReactElement => (
    <p className="max-w-md text-lead leading-relaxed">
      Ось схема: <UntrustedImage {...args} />
    </p>
  )
}
/** No usable address (`data:`, `javascript:`, a relative path): the description only. */
export const NoAddress: Story = { args: { src: undefined, alt: 'діаграма' } }
/** Without a description. */
export const Unnamed: Story = { args: { alt: '' } }
