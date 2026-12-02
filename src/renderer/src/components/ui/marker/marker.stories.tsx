import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Clock } from 'lucide-react'
import { Marker, MarkerContent, MarkerIcon } from '../marker'

const meta = { title: 'UI/Marker', component: Marker } satisfies Meta<typeof Marker>

export default meta
type Story = StoryObj<typeof meta>

export const Variants: Story = {
  render: (): ReactElement => (
    <div className="flex w-80 flex-col gap-4">
      {(['default', 'separator', 'border'] as const).map((variant) => (
        <Marker key={variant} variant={variant}>
          <MarkerIcon>
            <Clock />
          </MarkerIcon>
          <MarkerContent>Сьогодні, {variant}</MarkerContent>
        </Marker>
      ))}
    </div>
  )
}
