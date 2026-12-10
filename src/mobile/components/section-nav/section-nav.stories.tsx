import type { Meta, StoryObj } from '@storybook/react-vite'
import { SAMPLE_SECTIONS } from '../../model/story-samples'
import { SectionNav } from './section-nav'

const meta = {
  title: 'Mobile/SectionNav',
  component: SectionNav,
  args: { sections: SAMPLE_SECTIONS }
} satisfies Meta<typeof SectionNav>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
