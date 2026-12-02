import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { COMPONENT, COMPONENT_EMPTY } from '../components.fixtures'
import { ScaledPreview } from './scaled-preview'

const meta = {
  title: 'Domains/Components/ScaledPreview',
  component: ScaledPreview,
  args: { item: COMPONENT, onStatus: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ScaledPreview>

export default meta
type Story = StoryObj<typeof meta>

/** The sandbox page (preview.html) is part of the app build: here the frame may stay empty. */
export const Default: Story = {}
export const Dark: Story = { args: { item: { ...COMPONENT, previewBg: 'dark' } } }
export const NoCode: Story = { args: { item: COMPONENT_EMPTY } }
