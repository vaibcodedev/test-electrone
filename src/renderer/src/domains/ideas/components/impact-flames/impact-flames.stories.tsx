import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ImpactFlames } from './'

const meta = {
  title: 'Domains/Ideas/ImpactFlames',
  component: ImpactFlames,
  args: { impact: 3 }
} satisfies Meta<typeof ImpactFlames>

export default meta
type Story = StoryObj<typeof meta>

export const Top: Story = {}
export const Low: Story = { args: { impact: 1 } }
/** Every level side by side; level 0 draws nothing. */
export const Levels: Story = {
  render: (): ReactElement => (
    <div className="flex items-center gap-3">
      {[0, 1, 2, 3].map((n) => (
        <ImpactFlames key={n} impact={n} />
      ))}
    </div>
  )
}
