import { useEffect, useRef, useState } from 'react'
import { type PlanAiPreview } from '@shared/domain/plan-ai'
import { api } from '@/api/client'
import { type Request } from '../model/types'

const CLOSED: Request = { open: false, preview: null, sending: false, error: null }

/**
 * One request of ШІ у фінпланах: main builds it and shows it (`build`), «Надіслати» sends that very request by its id
 * (`send`). Closing the window while it is on its way cancels it and drops the answer.
 */
export function useShownRequest<R>(
  build: () => Promise<PlanAiPreview>,
  send: (id: string) => Promise<R>,
  onResult: (r: R) => void
): { state: Request; start: () => void; confirm: () => void; close: () => void } {
  const [state, setState] = useState<Request>(CLOSED)
  // Bumped on every start and close: an answer that comes for an older one is dropped.
  const round = useRef(0)
  const sending = useRef(false)
  useEffect(
    () => () => {
      if (sending.current) void api.ai.cancel()
    },
    []
  )
  return {
    state,
    start: () => {
      const mine = ++round.current
      setState({ ...CLOSED, open: true })
      build().then(
        (preview) => mine === round.current && setState((s) => ({ ...s, preview })),
        (e: Error) => mine === round.current && setState((s) => ({ ...s, error: e.message }))
      )
    },
    confirm: () => {
      const preview = state.preview
      if (!preview || state.sending) return
      const mine = round.current
      sending.current = true
      setState((s) => ({ ...s, sending: true, error: null }))
      send(preview.id).then(
        (r) => {
          sending.current = false
          if (mine !== round.current) return
          setState(CLOSED)
          onResult(r)
        },
        (e: Error) => {
          sending.current = false
          if (mine === round.current) setState((s) => ({ ...s, sending: false, error: e.message }))
        }
      )
    },
    close: () => {
      round.current++
      if (sending.current) {
        sending.current = false
        void api.ai.cancel()
      }
      // Only `open` changes: the window keeps its content through the exit animation.
      setState((s) => ({ ...s, open: false }))
    }
  }
}
