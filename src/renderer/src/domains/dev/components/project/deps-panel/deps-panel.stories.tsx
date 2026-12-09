import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEPS, DEPS_CLEAN, DEPS_PARTIAL } from '../../../hub.fixtures'
import { DepsPanel } from './'

const meta = {
  title: 'Domains/Dev/Project/DepsPanel',
  component: DepsPanel,
  args: { report: DEPS, hasPackage: true, checking: false, error: null, onCheck: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-136">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DepsPanel>

export default meta
type Story = StoryObj<typeof meta>

export const Checked: Story = {}
export const NeverChecked: Story = { args: { report: null } }
export const Checking: Story = { args: { checking: true } }
export const AllClean: Story = { args: { report: DEPS_CLEAN } }
export const NoLockfile: Story = { args: { report: DEPS_PARTIAL } }
export const Offline: Story = {
  args: { error: 'Немає зв’язку з реєстром npm — перевірте інтернет і спробуйте ще раз.' }
}
export const NoPackageJson: Story = { args: { report: null, hasPackage: false } }
