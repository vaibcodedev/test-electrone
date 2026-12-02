import type { Meta, StoryObj } from '@storybook/react-vite'
import { PaletteFrame } from '../palette-frame'
import { SuggestGroup } from './suggest-group'

const meta = {
  title: 'Domains/Search/SuggestGroup',
  component: SuggestGroup,
  args: { suggestions: ['snippet', 'note', 'library'], onPick: () => undefined },
  render: (args) => (
    <PaletteFrame>
      <SuggestGroup {...args} />
    </PaletteFrame>
  )
} satisfies Meta<typeof SuggestGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
