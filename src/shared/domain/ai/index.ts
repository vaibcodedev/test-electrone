/** AI providers, presets and settings. */

export {
  AI_PROTOCOLS,
  AI_PRESET_IDS,
  AI_PRESET_GROUPS,
  AI_PRESETS,
  presetNote,
  aiPreset,
  isLocalUrl
} from './presets'
export type { AiProtocol, AiPresetId, AiPresetGroup, AiPreset } from './presets'
export {
  aiSettingsSchema,
  DEFAULT_AI_SETTINGS,
  insecureAiAddress,
  INSECURE_AI_ADDRESS,
  aiConfigSchema,
  aiConfigPatchSchema,
  aiKeySchema,
  aiUsageSchema,
  aiSuggestTagsSchema,
  aiRequestKeySchema,
  aiCancelSchema
} from './settings'
export type {
  AiSettings,
  AiConfigPatch,
  AiUsage,
  AiStatus,
  AiTestResult,
  AiTagSuggestion,
  AiSuggestTagsInput,
  AiCancelInput
} from './settings'
