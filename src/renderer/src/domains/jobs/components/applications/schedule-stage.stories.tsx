import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useScheduleStore } from '../../model/schedule-stage'
import { ScheduleStageHost } from './schedule-stage'

const meta = {
  title: 'Domains/Jobs/Applications/ScheduleStageHost',
  component: ScheduleStageHost
} satisfies Meta<typeof ScheduleStageHost>

export default meta
type Story = StoryObj<typeof meta>

function Requested(): ReactElement {
  useState(() =>
    useScheduleStore.setState({
      request: {
        applicationId: 'a1',
        kind: 'technical',
        title: 'Коли співбесіда?',
        context: 'Senior React Developer · Northwind Studio'
      }
    })
  )
  return <ScheduleStageHost />
}

/** Nothing requested: the host draws nothing. */
export const Idle: Story = {}
/** A card asked to schedule the next stage: the dialog opens over the page. */
export const OpenDialog: Story = { render: (): ReactElement => <Requested /> }
