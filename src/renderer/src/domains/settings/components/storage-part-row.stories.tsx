import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { USAGE } from '../settings.fixtures'
import { partsOf } from '../model/storage'
import { StoragePartRow } from './storage-part-row'

const parts = partsOf(USAGE)

const meta = {
  title: 'Domains/Settings/StoragePartRow',
  component: StoragePartRow,
  args: { part: parts[0], onOpen: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <ul className="w-lg">
        <Story />
      </ul>
    )
  ]
} satisfies Meta<typeof StoragePartRow>

export default meta
type Story = StoryObj<typeof meta>

export const WithFolder: Story = {}
export const WithoutFolder: Story = { args: { part: parts[parts.length - 1] } }
export const NotMeasured: Story = { args: { part: { ...parts[0], bytes: null } } }
