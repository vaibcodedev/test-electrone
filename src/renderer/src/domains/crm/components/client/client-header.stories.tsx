import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ClientHeader } from './client-header'
import { CLIENT_AVOID, CLIENT_BARE, CLIENT_SUMMARY, PLATFORMS } from '../crm.fixtures'
import { inRecord } from '@/lib/storybook/in-record'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/Client/ClientHeader',
  component: ClientHeader,
  args: {
    c: CLIENT_SUMMARY,
    name: CLIENT_SUMMARY.name,
    onNameChange: () => undefined,
    patch: () => undefined
  },
  decorators: [
    seeded([[['platforms', 'list'], PLATFORMS]]),
    (Story): ReactElement => (
      <div className="max-w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ClientHeader>

export default meta
type Story = StoryObj<typeof meta>

export const View: Story = { decorators: [inRecord(false)] }
export const Edit: Story = { decorators: [inRecord(true)] }
export const NearlyEmpty: Story = {
  args: { c: CLIENT_BARE, name: CLIENT_BARE.name },
  decorators: [inRecord(false)]
}
export const AvoidLongName: Story = {
  args: { c: CLIENT_AVOID, name: CLIENT_AVOID.name },
  decorators: [inRecord(false)]
}
