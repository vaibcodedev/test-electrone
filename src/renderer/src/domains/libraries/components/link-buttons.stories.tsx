import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIBRARY } from '../libraries.fixtures'
import { LinkButtons } from './link-buttons'

const meta = {
  title: 'Domains/Libraries/LinkButtons',
  component: LinkButtons,
  args: { lib: LIBRARY }
} satisfies Meta<typeof LinkButtons>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const OnlyNpm: Story = { args: { lib: { ...LIBRARY, githubUrl: '', docsUrl: '' } } }
/** In the record header (soft variant). */
export const Soft: Story = { args: { variant: 'soft' } }
export const OnInk: Story = {
  args: { onInk: true },
  decorators: [
    (Story): ReactElement => (
      <div className="rounded-2xl bg-ink p-3">
        <Story />
      </div>
    )
  ]
}
