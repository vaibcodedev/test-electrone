import { useRef, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { sampleBuffer } from '../log-terminal/log-terminal.fixtures'
import { LogBody } from './'

const buffer = sampleBuffer()

function Body(args: Partial<Parameters<typeof LogBody>[0]>): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div className="flex h-72 w-3xl flex-col overflow-hidden rounded-2xl bg-(--code-bg) text-(--code-fg)">
      <LogBody
        bodyRef={ref}
        rows={buffer.rows}
        dropped={0}
        load="ready"
        running
        wrap={false}
        numbers={false}
        matches={new Map()}
        active={undefined}
        reveal={null}
        getText={() => ''}
        onRetry={() => undefined}
        {...args}
      />
    </div>
  )
}

const meta = {
  title: 'Domains/Dev/Project/LogBody',
  component: Body
} satisfies Meta<typeof Body>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Wrapped: Story = { args: { wrap: true } }
export const Numbered: Story = { args: { numbers: true, dropped: 2990 } }
export const Empty: Story = { args: { rows: [], running: false } }
export const Loading: Story = { args: { rows: [], load: 'loading' } }
