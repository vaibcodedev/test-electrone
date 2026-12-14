import { useEffect, useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { RowSkeleton } from '../row-skeleton'
import { SkeletonGate } from './'

/** A load of `ms` from mount: the gate in front of its content. */
function Load({ ms }: { ms: number }): ReactElement {
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), ms)
    return () => clearTimeout(t)
  }, [ms])
  return (
    <SkeletonGate loading={loading} fallback={<RowSkeleton />}>
      <div className="flex h-16 flex-col justify-center rounded-2xl bg-surface px-4 text-body">
        Дані за {ms} мс
      </div>
    </SkeletonGate>
  )
}

/** The load again on «Ще раз» (a fresh mount). */
function Demo({ ms }: { ms: number }): ReactElement {
  const [run, setRun] = useState(0)
  return (
    <div className="flex w-80 flex-col gap-3">
      <Load key={run} ms={ms} />
      <Button variant="soft" size="sm" className="self-start" onClick={() => setRun((r) => r + 1)}>
        Ще раз
      </Button>
    </div>
  )
}

const meta = {
  title: 'Common/Feedback/SkeletonGate',
  component: SkeletonGate,
  args: { loading: true, fallback: <RowSkeleton />, children: null }
} satisfies Meta<typeof SkeletonGate>

export default meta
type Story = StoryObj<typeof meta>

/** A quick load (80 ms): no skeleton frame at all, the content comes at once. */
export const QuickLoad: Story = { render: (): ReactElement => <Demo ms={80} /> }

/** 250 ms: the skeleton shows at 150 ms and stays its minimum (350 ms), then the content fades in. */
export const ShortLoad: Story = { render: (): ReactElement => <Demo ms={250} /> }

/** A slow load (1,5 s): the skeleton stays for all of it. */
export const SlowLoad: Story = { render: (): ReactElement => <Demo ms={1500} /> }
