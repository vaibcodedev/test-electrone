import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { UntrustedLink } from './untrusted-link'

const meta = {
  title: 'Common/Editor/UntrustedLink',
  component: UntrustedLink,
  args: { href: 'https://example.com/docs?ref=vault', children: 'документацію' }
} satisfies Meta<typeof UntrustedLink>

export default meta
type Story = StoryObj<typeof meta>

/** In running text: a click asks «Відкрити посилання?» with the whole address before anything opens. */
export const InText: Story = {
  render: (args): ReactElement => (
    <p className="max-w-md text-lead leading-relaxed">
      Дивіться <UntrustedLink {...args} /> перед стартом.
    </p>
  )
}
/** A long address with data in it: it wraps in the dialog, never leaves it. */
export const LongAddress: Story = {
  args: {
    href: `https://collector.example.net/p?d=${'c2VjcmV0LWRhdGE'.repeat(30)}`,
    children: 'звіт'
  }
}
