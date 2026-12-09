import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LinkPicker } from './'

const meta = {
  title: 'Common/Record/LinkPicker',
  component: LinkPicker,
  args: { entity: { type: 'idea', id: 'i1' }, linked: [] },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-96 justify-end">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LinkPicker>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const ProjectHint: Story = {
  args: {
    entity: { type: 'devProject', id: 'd1' },
    hint: 'Дошка, нотатки, сніпети, помилки й закладки проєкту — все на його сторінці.'
  }
}
