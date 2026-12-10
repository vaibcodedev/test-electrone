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
    opts: {
      recordText: boolean
      consent?: boolean
      key?: string
      /** At most this long per attempt. */
      timeoutMs?: number
      /** A helper request: refused rather than taking the last request of the day. */
      helper?: boolean
      /** The feature's own stop (a deadline): the request really ends. */
      signal?: AbortSignal
    }
  ): Promise<AiReply>
}

/** «Розумний пошук по базі»: more words for the question (synonyms, other forms); [] — search by its own words. */
export interface AiQueryExpander {
  expand(question: string, key?: string): Promise<string[]>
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
  /** Widens the search with the model's synonyms; without it — the question's own words only. */
  expander?: AiQueryExpander
  /** Tells every window a record of this type changed (EventBus). */
  changed: (type: EntityType) => void
  now?: () => number
}
