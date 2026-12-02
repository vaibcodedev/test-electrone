import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { refKey } from '@shared/wikilinks'
import type { ResolvedLink } from '@shared/domain/mentions'
import { WikiLink, WikiLinkTargets } from './wiki-link'

const LIVE: ResolvedLink = { type: 'idea', id: 'i1', title: 'Редизайн кабінету', state: 'live' }
const TRASHED: ResolvedLink = { type: 'note', id: 'n1', title: 'Стара нотатка', state: 'trashed' }
const targets = new Map([LIVE, TRASHED].map((t) => [refKey(t), t]))

const meta = {
  title: 'Common/Editor/WikiLink',
  component: WikiLink,
  args: { target: LIVE, children: 'Редизайн' }
} satisfies Meta<typeof WikiLink>

export default meta
type Story = StoryObj<typeof meta>

/** The three states of a record link in rendered text: live, in the trash, gone for good. */
export const States: Story = {
  render: (): ReactElement => (
    <WikiLinkTargets value={targets}>
      <p className="max-w-md text-body leading-relaxed">
        Дивіться <WikiLink target={LIVE}>Редизайн</WikiLink>,{' '}
        <WikiLink target={TRASHED}>стара</WikiLink> та{' '}
        <WikiLink target={{ type: 'board', id: 'gone' }}>видалена дошка</WikiLink>.
      </p>
    </WikiLinkTargets>
  )
}
/** Not resolved yet: the label as written. */
export const Unresolved: Story = {}
