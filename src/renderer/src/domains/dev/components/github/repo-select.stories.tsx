import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { REPOS } from '../../dev.fixtures'
import { RepoSelect } from './repo-select'

const meta = {
  title: 'Domains/Dev/Github/RepoSelect',
  component: RepoSelect,
  args: { value: undefined, onChange: () => undefined, allLabel: 'Усі репозиторії' },
  decorators: [seeded([[['github', 'repos', { force: false }], REPOS]])]
} satisfies Meta<typeof RepoSelect>

export default meta
type Story = StoryObj<typeof meta>

export const All: Story = {}
export const Picked: Story = { args: { value: 'acme/vault-landing' } }
