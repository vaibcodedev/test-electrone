import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SeedSetRow } from './'

const meta = {
  title: 'Domains/Settings/SeedSetRow',
  component: SeedSetRow,
  args: {
    info: { seeded: [], filling: null, canSwitch: true },
    filling: false,
    busy: false,
    onFill: () => undefined,
    onReseed: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-3xl flex-col gap-2">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SeedSetRow>

export default meta
type Story = StoryObj<typeof meta>

/** An untouched test database: «Заповнити» writes the set in place. */
export const Empty: Story = {}

/** A set is in: another one replaces it through «Заповнити заново» (wipe + relaunch). */
export const Filled: Story = {
  args: { info: { seeded: ['demo', 'many'], filling: null, canSwitch: true } }
}

/** Being written: the controls wait, the progress shows the section. */
export const Filling: Story = {
  args: {
    filling: true,
    info: {
      seeded: [],
      filling: { set: 'many', done: 7, total: 26, step: 'Закладки' },
      canSwitch: true
    }
  }
}

/** Under `npm run dev`: no relaunch, the hint gives the command. */
export const Dev: Story = {
  args: { info: { seeded: ['states'], filling: null, canSwitch: false } }
}
