/**
 * «Вакансії» and «Фриланс» for the phone, field by field (an allowlist, as sections-records.ts). The long texts that
 * are only read on the computer (job posts, cover letters of vacancies) and every file stay there.
 */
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
