import { createElement, type ReactElement, type ReactNode } from 'react'
import type { Decorator } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'

function Mode({ editing, children }: { editing: boolean; children?: ReactNode }): ReactElement {
  const props = { mode: { editing, setEditing: () => undefined }, children }
  return createElement(RecordMode, props)
}

/** The record around a component: view (`false`) or edit (`true`) mode. */
export function inRecord(editing: boolean): Decorator {
  return function InRecord(Story): ReactElement {
    return createElement(Mode, { editing }, createElement(Story))
  }
}
