import type { ReactElement } from 'react'
import { Marker, MarkerContent, MarkerIcon } from '@/components/ui/marker'
import { Message, MessageContent } from '@/components/ui/message'
import { Spinner } from '@/components/ui/spinner'

/** The answer being written: a status line instead of the bubble. */
export function ThinkingMessage({ search }: { search: boolean }): ReactElement {
  return (
    <Message align="start">
      <MessageContent>
        <Marker role="status">
          <MarkerIcon>
            <Spinner />
          </MarkerIcon>
          <MarkerContent>{search ? 'Шукаю в базі й думаю…' : 'Думаю…'}</MarkerContent>
        </Marker>
      </MessageContent>
    </Message>
  )
}
