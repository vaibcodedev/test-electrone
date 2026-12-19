/**
 * Adding from the phone in unit tests: a real Vault database with every module an operation reaches, the real Worker
 * over a fake D1, the phone's side (seal + put) and Vault's intake. Test files mock 'electron' and the logger first.
 */
import { PhoneWriter } from '@shared/domain/phone/client'
import { newDataKey, sha256 } from '@shared/domain/phone/crypto'
import { randomBytes, randomToken, toBase64Url } from '@shared/domain/phone/encoding'
import { PhoneInboxClient } from '@shared/domain/phone/inbox-client'
import { deriveInboxKey, openInboxResult, sealInboxItem } from '@shared/domain/phone/inbox-crypto'
import {
  INBOX_ITEM_FORMAT,
  inboxResultSchema,
  type InboxResult,
  type PhoneOpInput
} from '@shared/domain/phone/ops'
import { PHONE_SECTIONS, type PhoneSection } from '@shared/domain/phone/snapshot'
import { IdeasModule } from '@main/domains/ideas'
import { KnowledgeModule } from '@main/domains/knowledge'
import { FinanceModule } from '@main/domains/finance'
import { FreelanceModule } from '@main/domains/freelance'
import { InboxIntake, type IntakeOutcome } from '@main/services/phone/inbox/intake'
import { InboxLedger } from '@main/services/phone/inbox/ledger'
import type { InboxApi } from '@main/services/phone/inbox/types'
import type { PhoneSources } from '@main/services/phone/sources'
import { openVault, type Vault } from './vault'
import { fakeCloud, ORIGIN, type FakeCloud } from './phone'

export const INSTALL = 'AAAAAAAAAAAAAAAAAAAAAA'
export const newItemId = (): string => toBase64Url(randomBytes(16))

export interface InboxSetup {
  v: Vault
  api: InboxApi
  /** The modules' whole APIs, to read back what was made. */
  ideas: IdeasModule
  knowledge: KnowledgeModule
  fin: FinanceModule
  cloud: FakeCloud
  writer: PhoneWriter
  phone: PhoneInboxClient
  ledger: InboxLedger
  intake: InboxIntake
  /** The inbox key as Vault derives it. */
  key: string
  sections: PhoneSection[]
  clock: { now: number }
  /** Seals and sends an operation as the phone does; returns the item id. */
  send: (op: PhoneOpInput, id?: string, key?: string) => Promise<string>
  /** One intake cycle. */
  take: () => Promise<IntakeOutcome>
  /** Vault's answer as the phone reads it; null — still pending or unknown. */
  answer: (id: string) => Promise<InboxResult | null>
  close: () => void
}

export async function inboxSetup(): Promise<InboxSetup> {
  const v = openVault()
  const ideas = new IdeasModule(v.m, v.boards)
  const knowledge = new KnowledgeModule(v.m)
  const freelance = new FreelanceModule(v.m, v.crm)
  const fin = new FinanceModule(v.m, freelance)
  for (const d of [
    ideas.descriptor,
    ...knowledge.descriptors,
    fin.debts.descriptor,
    fin.plans.descriptor
  ])
    v.registry.register(d)
  // The phone's sources read more than the inbox writes (goals, the portfolio): the same object serves both.
  const api: InboxApi & Pick<PhoneSources, 'goals' | 'cases'> = {
    checklists: v.api.checklists,
    templates: v.api.templates,
    clients: v.api.clients,
    projects: v.api.projects,
    platforms: v.api.platforms,
    finance: fin.api(),
    debts: fin.debts.api(),
    plans: fin.plans.api(),
    ideas: ideas.api(),
    notes: knowledge.notesApi(),
    claude: knowledge.claudeApi(),
    libraries: knowledge.librariesApi(),
    problems: knowledge.problemsApi(),
    events: v.api.events,
    boards: v.api.boards,
    cards: v.api.cards,
    tags: { list: async () => v.tags.list(), create: async (input) => v.tags.create(input) },
    proposals: freelance.proposalsApi(),
    redflags: freelance.redFlagsApi(),
    goals: freelance.goalsApi(),
    cases: freelance.casesApi(),
    bookmarks: knowledge.bookmarksApi(),
    english: v.api.english,
    jobs: v.api.jobs,
    timer: v.api.timer,
    // Every linked record live: a link the phone's copy hides is one of a type it never gets.
    mentions: {
      resolve: async (refs) => refs.map((r) => ({ ...r, title: '', state: 'live' as const }))
    }
  }
  const clock = { now: new Date(2026, 11, 11, 12).getTime() }
  const cloud = fakeCloud(() => clock.now)
  const writer = new PhoneWriter(cloud.fetch, ORIGIN, cloud.owner, INSTALL)
  const read = randomToken()
  await writer.claim(false)
  await writer.setReader(await sha256(read))
  const key = await deriveInboxKey(newDataKey())
  const ledger = new InboxLedger(v.db)
  const sections: PhoneSection[] = [...PHONE_SECTIONS]
  const intake = new InboxIntake({
    ledger,
    api: () => api,
    sections: () => sections,
    now: () => clock.now
  })
  const phone = new PhoneInboxClient(cloud.fetch, { url: ORIGIN, read })
  return {
    v,
    api,
    ideas,
    knowledge,
    fin,
    cloud,
    writer,
    phone,
    ledger,
    intake,
    key,
    sections,
    clock,
    send: async (op, id = newItemId(), sealKey = key) => {
      const item = { format: INBOX_ITEM_FORMAT, protocol: 1, id, createdAt: clock.now, op }
      await phone.put(id, await sealInboxItem(id, JSON.stringify(item), sealKey))
      return id
    },
    take: () => intake.cycle(writer, key),
    answer: async (id) => {
      const [s] = await phone.status([id])
      if (!s?.result) return null
      return inboxResultSchema.parse(JSON.parse(await openInboxResult(id, s.result, key)))
    },
    close: () => v.close()
  }
}
