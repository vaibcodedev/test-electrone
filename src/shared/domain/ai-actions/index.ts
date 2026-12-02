/**
 * What the chat ШІ may propose: one entry per action — its zod schema (fields and limits taken from the module's
 * own input schema, so an action that passes here can't fail the module on length), the record type it makes,
 * the fields line for the model and the fields «Змінити» edits. Main applies them (services/ai/actions.ts), the
 * renderer previews them; a new action = one entry here + one in main. No money, no deletions.
 */

export { AI_ACTIONS, aiActionEditsSchema, withEdits } from './catalog'
export type { AiActionEdits } from './catalog'
export {
  LOCAL_WHEN,
  parseLocalWhen,
  APPEND_MAX,
  TAGS_MAX,
  COLUMNS_MAX,
  CHECKS_MAX,
  aiActionSchema,
  AI_ACTION_SCHEMAS,
  AI_ACTION_TYPES,
  EDIT_ACTIONS
} from './schemas'
export type {
  AiAction,
  AiActionType,
  AiActionOf,
  AiEditInput,
  AiEditField,
  AiActionMeta
} from './schemas'
