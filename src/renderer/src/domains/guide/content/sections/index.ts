import type { ReactNode } from 'react'
import { CircleHelp } from 'lucide-react'
import type { GuideSection } from '../../model/types'
import { startSection } from './start'
import { homeSection } from './home'
import { reviewSection } from './review'
import { workSection } from './work'
import { freelanceSection } from './freelance'
import { jobsSection } from './jobs'
import { financeSection } from './finance'
import { financeDebtsSection } from './finance-debts'
import { financePlansSection } from './finance-plans'
import { knowledgeSection } from './knowledge'
import { inspirationSection } from './inspiration'
import { devSection } from './dev'
import { crossSection } from './cross'
import { navSection } from './nav'
import { shortcutsSection } from './shortcuts'
import { extensionSection } from './extension'
import { telegramSection } from './telegram'
import { phoneSection } from './phone'
import { aiSection } from './ai'
import { dataSection } from './data'
import { sandboxSection } from './sandbox'
import { updatesSection } from './updates'
import { troubleSection } from './trouble'

/** Guide content: one entry per section of the table of contents, in reading order. */
export function sections(faq: ReactNode): GuideSection[] {
  return [
    startSection,
    homeSection,
    reviewSection,
    workSection,
    freelanceSection,
    jobsSection,
    financeSection,
    financeDebtsSection,
    financePlansSection,
    knowledgeSection,
    inspirationSection,
    devSection,
    crossSection,
    navSection,
    shortcutsSection,
    extensionSection,
    telegramSection,
    phoneSection,
    aiSection,
    dataSection,
    sandboxSection,
    updatesSection,
    troubleSection,
    {
      id: 'faq',
      title: 'Питання й відповіді',
      icon: CircleHelp,
      body: faq
    }
  ]
}

export const SECTION_IDS = sections(null).map((s) => s.id)
