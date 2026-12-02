import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { WORD } from '../dashboard.fixtures'
import { EnglishTile } from './english-tile'

const meta = {
  title: 'Domains/Dashboard/EnglishTile',
  component: EnglishTile,
  args: { due: 8, word: WORD },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EnglishTile>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NothingDue: Story = { args: { due: 0 } }
export const NoWords: Story = { args: { due: 0, word: null } }
