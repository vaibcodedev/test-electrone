/**
 * Typical prices per 1M tokens (USD) for «Приблизна вартість»: only what an official price page says, the rest is
 * left to the person («Ціна за 1M токенів» in the settings). Prices change — the date is shown next to them.
 */

import type { AiPresetId } from './presets'

/** USD per 1M tokens of the question (input) and of the answer (output). */
export interface AiPriceValue {
  input: number
  output: number
}

export interface AiTypicalPrice extends AiPriceValue {
  /** Where the numbers come from, in Ukrainian («Claude Haiku 5.5, ціна Anthropic на 03.11.2026»). */
  note: string
}

/** When the table was checked against the providers’ pages. */
export const AI_PRICES_CHECKED = '03.11.2026'

/**
 * Anthropic’s list prices (platform.claude.com, models overview, as of AI_PRICES_CHECKED). Haiku 5.5 — for prompts up
 * to 100K tokens (Vault’s requests are far below). OpenAI, DeepSeek and Mistral are not here: their current prices
 * for the presets’ models were not verified, so the person types them.
 */
const MODEL_PRICES: Record<string, { name: string; input: number; output: number }> = {
  'claude-haiku-5-5': { name: 'Claude Haiku 5.5', input: 0.1, output: 0.5 },
  'claude-sonnet-5-5': { name: 'Claude Sonnet 5.5', input: 2, output: 10 },
  'claude-opus-5-5': { name: 'Claude Opus 5.5', input: 4, output: 20 }
}

/** Presets whose own choice is a free tier: their requests cost nothing while the person stays on it. */
function freeTier(preset: AiPresetId, model: string): boolean {
  if (preset === 'gemini') return true
  return preset === 'openrouter' && (model === 'openrouter/free' || model.endsWith(':free'))
}

/** The typical price of a model, or null when Vault doesn't know it (then nothing is counted until the person sets one). */
export function typicalPrice(preset: AiPresetId, model: string): AiTypicalPrice | null {
  if (freeTier(preset, model))
    return {
      input: 0,
      output: 0,
      note: 'безкоштовний рівень — $0; якщо ввімкнули оплату в сервісі, вкажіть ціну моделі'
    }
  const known = preset === 'anthropic' ? MODEL_PRICES[model] : undefined
  return known
    ? {
        input: known.input,
        output: known.output,
        note: `ціна ${known.name} за сторінкою Anthropic на ${AI_PRICES_CHECKED}`
      }
    : null
}
