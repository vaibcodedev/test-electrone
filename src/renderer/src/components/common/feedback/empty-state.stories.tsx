import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowRight, Inbox, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from './empty-state'

const meta = {
  title: 'Common/Feedback/EmptyState',
  component: EmptyState,
  args: { icon: Inbox, title: 'Ідей поки немає', hint: 'Запишіть першу — вона з’явиться тут.' }
} satisfies Meta<typeof EmptyState>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithCta: Story = {
  args: { cta: { label: 'Додати ідею', icon: Plus, onClick: () => undefined } }
}

/** `variant: 'lime'` only on a screen whose header has no lime button. */
export const LimeCta: Story = {
  args: { cta: { label: 'Створити дошку', onClick: () => undefined, variant: 'lime' } }
}

/** A move to another screen: the arrow after the label. */
export const CtaWithArrow: Story = {
  args: { cta: { label: 'До вакансій', iconEnd: ArrowRight, onClick: () => undefined } }
}

export const DisabledCta: Story = {
  args: { cta: { label: 'Додати', onClick: () => undefined, disabled: true } }
}

export const Illustrated: Story = {
  args: { icon: undefined, illustration: 'rocket', illustrationSize: 'lg' }
}

/** `action`: anything else, e.g. a `subtle` button inside a surface card. */
export const CustomAction: Story = {
  render: (args): ReactElement => (
    <EmptyState {...args} action={<Button variant="subtle">Імпортувати</Button>} />
  )
}

export const TitleOnly: Story = { args: { hint: undefined } }
