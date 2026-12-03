import type { ReactElement, ReactNode } from 'react'
import { P } from '../paragraph'
import { Steps } from '../steps'
import { Sub } from '../sub'
import { Screens } from '../screens'
import { Tip } from '../tip'

/** A hub section: what each screen is for, «як працювати» steps and tips. */
export function Hub({
  intro,
  screens,
  steps,
  tips
}: {
  intro?: ReactNode
  screens: [string, ReactNode][]
  steps: ReactNode[]
  tips?: ReactNode[]
}): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      {intro && <P>{intro}</P>}
      <Screens items={screens} />
      <Sub>Як працювати</Sub>
      <Steps items={steps} />
      {tips?.map((t, i) => (
        <Tip key={i}>{t}</Tip>
      ))}
    </div>
  )
}
