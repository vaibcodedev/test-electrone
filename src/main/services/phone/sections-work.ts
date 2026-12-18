/**
 * «Вакансії» and «Фриланс» for the phone, field by field (an allowlist, as sections-records.ts). The long texts that
 * are only read on the computer (job posts, cover letters of vacancies) and every file stay there.
 */
import { PROPOSALS_MAX } from '@shared/domain/phone/sections-freelance'
import { APPLICATIONS_MAX } from '@shared/domain/phone/sections-more'
import type { SectionData } from '@shared/domain/phone/snapshot'
import { pageAll, type Favorites, type PhoneSources, type TagNames } from './sources'

type S = PhoneSources

/** The company cards the form offers at most. */
const COMPANIES_MAX = 1000

/** The newest vacancies («Обране» first, as the page) with all their stages; the company cards by name. */
export async function jobsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'jobs'>> {
  const out: SectionData<'jobs'> = { applications: [], stages: [], companies: [] }
  for (const a of await src.jobs.list({ limit: APPLICATIONS_MAX, offset: 0 })) {
    out.applications.push({
      id: a.id,
      updatedAt: a.updatedAt,
      tags: tags.of(a.tags),
      favorite: fav.has('application', a.id),
      title: a.title,
      company: a.company,
      companyId: a.companyId,
      status: a.status,
      appliedAt: a.appliedAt,
      url: a.url,
      salaryMin: a.salaryMin,
      salaryMax: a.salaryMax,
      currency: a.currency,
      format: a.format,
      location: a.location,
      contact: a.contact,
      followUpAt: a.followUpAt,
      notes: a.notes
    })
    if (!a.stageCount) continue
    for (const st of (await src.jobs.get(a.id))?.stages ?? [])
      out.stages.push({
        id: st.id,
        updatedAt: st.updatedAt,
        applicationId: a.id,
        kind: st.kind,
        title: st.title,
        at: st.at,
        durationMin: st.durationMin,
        deadlineAt: st.deadlineAt,
        status: st.status,
        location: st.location,
        interviewers: st.interviewers,
        notes: st.notes
      })
  }
  const companies = await pageAll((q) => src.jobs.companies(q))
  out.companies = companies.slice(0, COMPANIES_MAX).map((c) => ({ id: c.id, name: c.name }))
  return out
}

/** The newest proposals («Обране» first, as the page) and the live platforms with their currency. */
export async function proposalsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'proposals'>> {
  const platforms = (await src.platforms.list()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    currency: p.currency
  }))
  const items = (await src.proposals.list({ limit: PROPOSALS_MAX, offset: 0 })).map((p) => ({
    id: p.id,
    updatedAt: p.updatedAt,
    tags: tags.of(p.tags),
    favorite: fav.has('proposal', p.id),
    platformId: p.platformId,
    jobTitle: p.jobTitle,
    jobUrl: p.jobUrl,
    niche: p.niche,
    status: p.status,
    sentAt: p.sentAt,
    bidType: p.bidType,
    bidAmount: p.bidAmount,
    clientName: p.clientName,
    clientCountry: p.clientCountry,
    coverLetter: p.coverLetter,
    notes: p.notes,
    starred: p.starred
  }))
  return { items, platforms }
}

export async function redflagsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'redflags'>> {
  return (await pageAll((q) => src.redflags.list(q))).map((f) => ({
    id: f.id,
    updatedAt: f.updatedAt,
    tags: tags.of(f.tags),
    favorite: fav.has('redflag', f.id),
    title: f.title,
    signs: f.signs,
    action: f.action,
    severity: f.severity
  }))
}

/** Active goals with their progress in the current week or month, as «Цілі» counts it now. */
export async function goalsSection(src: S): Promise<SectionData<'goals'>> {
  const names = new Map((await src.platforms.list()).map((p) => [p.id, p.name]))
  return (await src.goals.progress()).map((g) => ({
    id: g.id,
    title: g.title,
    metric: g.metric,
    period: g.period,
    target: g.target,
    current: g.current,
    ratio: g.ratio,
    currency: g.currency,
    platformName: g.platformId ? (names.get(g.platformId) ?? null) : null,
    periodStart: g.periodStart,
    periodEnd: g.periodEnd
  }))
}

/** Portfolio cases by name: no cover picture, no texts. */
export async function portfolioSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'portfolio'>> {
  return (await pageAll((q) => src.cases.list(q))).map((c) => ({
    id: c.id,
    updatedAt: c.updatedAt,
    tags: tags.of(c.tags),
    favorite: fav.has('case', c.id),
    title: c.title,
    niche: c.niche,
    client: c.client,
    stack: c.stack,
    url: c.url
  }))
}
