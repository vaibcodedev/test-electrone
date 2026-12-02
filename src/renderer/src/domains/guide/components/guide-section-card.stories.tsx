import type { Meta, StoryObj } from '@storybook/react-vite'
import { SECTION } from '../guide.fixtures'
import { GuideSectionCard } from './guide-section-card'

const meta = {
  title: 'Domains/Guide/GuideSectionCard',
  component: GuideSectionCard,
  args: { section: SECTION, onOpenRoute: () => undefined }
} satisfies Meta<typeof GuideSectionCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithIllustration: Story = {
  args: { section: { ...SECTION, illustration: 'bulb' } }
}
export const WithoutRoute: Story = { args: { section: { ...SECTION, route: undefined } } }
