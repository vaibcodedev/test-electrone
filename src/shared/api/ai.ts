/** AI: presets, plan AI and the AI chat. */

import type {
  AiCancelInput,
  AiConfigPatch,
  AiStatus,
  AiSuggestTagsInput,
  AiTagSuggestion,
  AiTestResult
} from '../domain/ai'
import type {
  AiActionRef,
  AiApplyInput,
  AiApplyResult,
  AiChat,
  AiChatSendInput,
  AiChatSummary
} from '../domain/ai-chat'
import type { PlanAiPreview, PlanDraftResult, PlanExplainResult } from '../domain/plan-ai'

/** «Штучний інтелект» on the person's own key: requests go only from main, the key never comes back. */
export interface AiApi {
  status(): Promise<AiStatus>
  /** Switch, provider, address, model, daily limit; a new provider starts from its recommended model. */
  setConfig(patch: AiConfigPatch): Promise<AiStatus>
  /** Key of the chosen provider, stored encrypted (OS keychain). */
  setKey(args: { key: string }): Promise<AiStatus>
  clearKey(): Promise<AiStatus>
  /** A tiny request without any record text; a plain Ukrainian error when it fails. */
  test(): Promise<AiTestResult>
  /** Chat models the chosen provider offers this key, sorted; [] when it lists none. */
  models(): Promise<string[]>
  /**
   * Up to five tags for a record (existing ones preferred). A cloud provider needs `consent: true` once —
   * after the warning that the record text goes to it.
   */
  suggestTags(input: AiSuggestTagsInput): Promise<AiTagSuggestion[]>
  /**
   * Aborts the request started with this key (the chat's «Зупинити», a closed record or plan window); other
   * features' requests go on. Without a key — only requests started without one.
   */
  cancel(input?: AiCancelInput): Promise<void>
}

/**
 * ШІ у фінпланах, only on the person's button. `preview*` builds the request in main and returns it as text to read
 * (nothing is sent); `draft` / `explain` send exactly that request by its id. Only plan parameters and sums go — no
 * titles, names, notes or ids; the draft also carries the phrase typed for it. Nothing is written to the base.
 */
export interface PlanAiApi {
  /** «Заповнити з фрази» in «Новий план»: the request for the phrase. */
  previewDraft(input: { phrase: string }): Promise<PlanAiPreview>
  /** «Пояснити розрахунок»: the request with the plan's computed figures. */
  previewExplain(input: { planId: string }): Promise<PlanAiPreview>
  /** Sends the shown draft request: the form's fields, checked by the plan's rules, or why not. */
  draft(input: { id: string }): Promise<PlanDraftResult>
  /** Sends the shown explanation request: the model's text and the numbers in it the app didn't give. */
  explain(input: { id: string }): Promise<PlanExplainResult>
}

/**
 * «Чат ШІ» (the panel on the right, Ctrl+J). History lives on this computer only; an action proposed by the model
 * changes the base only through `apply` — the renderer names the action, main re-checks and runs it.
 */
export interface AiChatApi {
  /** Chats, most recent first. */
  list(): Promise<AiChatSummary[]>
  get(id: string): Promise<AiChat | null>
  remove(id: string): Promise<void>
  /**
   * The question → the chat with it and the answer (a new chat when `chatId` is null). The open record and,
   * with `search`, records found in the base go with it; a cloud provider needs `consent: true` once.
   */
  send(input: AiChatSendInput): Promise<AiChat>
  /**
   * «Застосувати»: runs the action (checked again), returns the record created or changed. `edits` — the fields
   * changed in «Змінити»: main keeps only the ones the action offers and validates them with the module's limits.
   */
  apply(input: AiApplyInput): Promise<AiApplyResult>
  /** «Скасувати» in the toast: the new record goes, the changed one is rolled back. */
  undo(ref: AiActionRef): Promise<AiChat>
  /** «Скасувати» on the card: the action stays in the chat, crossed out. */
  dismiss(ref: AiActionRef): Promise<AiChat>
  /** «Повернути»: a cancelled action is proposed again. */
  reopen(ref: AiActionRef): Promise<AiChat>
}
