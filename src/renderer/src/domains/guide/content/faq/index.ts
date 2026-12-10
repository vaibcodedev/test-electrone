import type { Faq } from '../../model/types'
import { RECORDS_FAQ } from './records'
import { SEARCH_FAQ } from './search'
import { DATA_FAQ } from './data'
import { EXTENSION_AI_FAQ } from './extension-ai'
import { TELEGRAM_FAQ } from './telegram'
import { PHONE_FAQ } from './phone'
import { MODULES_FAQ } from './modules'
import { FINANCE_FAQ } from './finance'
import { WORK_FAQ } from './work'
import { EDITING_FAQ } from './editing'

/** FAQ answers, in display order. Ids are anchors (/guide#faq-<id>) used across the app — never rename them. */
export const FAQ: Faq[] = [
  ...RECORDS_FAQ,
  ...SEARCH_FAQ,
  ...DATA_FAQ,
  ...EXTENSION_AI_FAQ,
  ...TELEGRAM_FAQ,
  ...PHONE_FAQ,
  ...MODULES_FAQ,
  ...FINANCE_FAQ,
  ...WORK_FAQ,
  ...EDITING_FAQ
]

export const FAQ_IDS: ReadonlySet<string> = new Set(FAQ.map((f) => f.id))
