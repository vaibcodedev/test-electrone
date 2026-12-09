import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEPS, DEPS_CLEAN, DEPS_PARTIAL } from '../../../hub.fixtures'
import { DepsPanel } from './'

const OFFLINE = 'Немає зв’язку з реєстром npm — перевірте інтернет і спробуйте ще раз.'

const meta = {
  title: 'Domains/Dev/Project/DepsPanel',
  component: DepsPanel,
  args: { report: DEPS, hasPackage: true, checking: false, error: null, onCheck: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-138">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DepsPanel>

export default meta
type Story = StoryObj<typeof meta>

export const Checked: Story = {}
export const NeverChecked: Story = { args: { report: null } }
export const FirstCheckRunning: Story = { args: { report: null, checking: true } }
export const Rechecking: Story = { args: { checking: true } }
export const AllClean: Story = { args: { report: DEPS_CLEAN } }
export const NoLockfile: Story = { args: { report: DEPS_PARTIAL } }
/** The check failed and there is no earlier result: the reason with «Спробувати ще». */
export const Offline: Story = { args: { report: null, error: OFFLINE } }
/** The check failed, the last result stays under the reason. */
export const OfflineWithResult: Story = { args: { error: OFFLINE } }
export const NoPackageJson: Story = { args: { report: null, hasPackage: false } }
