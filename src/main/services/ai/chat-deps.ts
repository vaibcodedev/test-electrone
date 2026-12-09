/** What the chat service needs from the rest of main (the composition root hands them). */

import type { EntityRef } from '@shared/domain/common'
import type { EntityType } from '@shared/entity-types'
import type { AiReply, AiRequest } from './adapter'
import type { AiChatHistory } from './chat-store'
import { AiActionRunner } from './actions'
import type { ChatRecord } from './chat-prompt'

/** AiService as the chat sees it: one request with its checks, limit and usage. */
export interface AiRequester {
  request(
    req: Omit<AiRequest, 'timeoutMs' | 'signal'>,
    opts: { recordText: boolean; consent?: boolean; key?: string }
  ): Promise<AiReply>
}

/** The base as the chat reads it (container wires the registry and the search index). */
export interface AiChatBase {
  /** Title and text of a live record (the text the search indexes); null when it's gone or in the trash. */
  record(ref: EntityRef): ChatRecord | null
  /** Live records matching the words, best first: all the words, or — `any` — one of them. */
  search(words: string[], opts: { any: boolean; limit: number }): EntityRef[]
  /** Titles of the live boards, most recent first (the model picks a board for a card by name). */
  boards(): string[]
}

export interface AiChatDeps {
  ai: AiRequester
  history: AiChatHistory
  base: AiChatBase
  actions: AiActionRunner
  /** Tells every window a record of this type changed (EventBus). */
  changed: (type: EntityType) => void
  now?: () => number
}
