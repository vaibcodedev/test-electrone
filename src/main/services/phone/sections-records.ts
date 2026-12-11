/**
 * Records for the phone, field by field (an allowlist: a new column in a table never reaches the phone by itself).
 * Text only: no pictures, icons, covers or attachments.
 */
import type { SectionData } from '@shared/domain/phone/snapshot'
import { pageAll, type Favorites, type PhoneSources, type TagNames } from './sources'

type S = PhoneSources

export async function checklistsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'checklists'>> {
  const lists = await pageAll((q) => src.checklists.list(q))
  const out: SectionData<'checklists'> = []
  for (const c of lists) {
    const details = await src.checklists.get(c.id)
    if (!details) continue
    out.push({
      id: c.id,
      updatedAt: c.updatedAt,
      tags: tags.of(c.tags),
      title: c.title,
      description: c.description,
      kind: c.kind,
      favorite: fav.has('checklist', c.id),
      total: c.total,
      done: c.done,
      ...(c.kind === 'run'
        ? {
            trackedMinutes: (await src.timer.summary({ type: 'checklist', id: c.id })).totalMinutes
          }
        : {}),
      items: details.items.map((i) => ({
        id: i.id,
        text: i.text,
        hint: i.hint,
        section: i.section,
        done: i.done
      }))
    })
  }
  return out
}

export async function templatesSection(src: S, tags: TagNames): Promise<SectionData<'templates'>> {
  return (await pageAll((q) => src.templates.list(q))).map((t) => ({
    id: t.id,
    updatedAt: t.updatedAt,
    tags: tags.of(t.tags),
    title: t.title,
    situation: t.situation,
    purpose: t.purpose,
    trigger: t.trigger,
    note: t.note,
    versions: [
      { name: t.bodyName, body: t.body },
      ...t.versions.map((v) => ({ name: v.name, body: v.body }))
    ]
  }))
}

/** Clients and their projects with the sums Vault counts (paid, outstanding). No access records, no admin links. */
export async function clientsSection(src: S, tags: TagNames): Promise<SectionData<'clients'>> {
  const clients = (await pageAll((q) => src.clients.list(q))).map((c) => ({
    id: c.id,
    updatedAt: c.updatedAt,
    tags: tags.of(c.tags),
    name: c.name,
    company: c.company,
    email: c.email,
    phone: c.phone,
    messenger: c.messenger,
    website: c.website,
    country: c.country,
    status: c.status,
    currency: c.currency,
    notes: c.notes,
    howToCommunicate: c.howToCommunicate,
    projectCount: c.projectCount,
    activeProjectCount: c.activeProjectCount,
    paid: c.paid,
    outstanding: c.outstanding,
    overdue: c.overdue,
    platformId: c.platformId
  }))
  const projects = (await pageAll((q) => src.projects.list(q))).map((p) => ({
    id: p.id,
    updatedAt: p.updatedAt,
    tags: tags.of(p.tags),
    clientId: p.clientId,
    clientName: p.clientName,
    platformId: p.platformId,
    platformName: p.platformName,
    title: p.title,
    description: p.description,
    status: p.status,
    billing: p.billing,
    rate: p.rate,
    fixedPrice: p.fixedPrice,
    currency: p.currency,
    startAt: p.startAt,
    dueAt: p.dueAt,
    repoUrl: p.repoUrl,
    stagingUrl: p.stagingUrl,
    prodUrl: p.prodUrl,
    trackedMinutes: p.trackedMinutes,
    paid: p.paid,
    outstandingAmount: p.outstandingAmount,
    overduePayments: p.overduePayments
  }))
  // The platform filter: names and colours only (no fees, notes or checklists of a platform).
  const platforms = (await src.platforms.list()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color
  }))
  return { clients, projects, platforms }
}

export async function ideasSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'ideas'>> {
  return (await pageAll((q) => src.ideas.list(q))).map((i) => ({
    id: i.id,
    updatedAt: i.updatedAt,
    tags: tags.of(i.tags),
    favorite: fav.has('idea', i.id),
    title: i.title,
    body: i.body,
    status: i.status,
    impact: i.impact
  }))
}

export async function notesSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'notes'>> {
  return (await pageAll((q) => src.notes.list(q))).map((n) => ({
    id: n.id,
    updatedAt: n.updatedAt,
    tags: tags.of(n.tags),
    favorite: fav.has('note', n.id),
    title: n.title,
    body: n.body,
    folder: n.folder
  }))
}

export async function claudeSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'claude'>> {
  return (await pageAll((q) => src.claude.list(q))).map((c) => ({
    id: c.id,
    updatedAt: c.updatedAt,
    tags: tags.of(c.tags),
    favorite: fav.has('claude', c.id),
    kind: c.kind,
    title: c.title,
    summary: c.summary,
    content: c.content,
    url: c.url,
    works: c.works
  }))
}

export async function librariesSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'libraries'>> {
  return (await pageAll((q) => src.libraries.list(q))).map((l) => ({
    id: l.id,
    updatedAt: l.updatedAt,
    tags: tags.of(l.tags),
    favorite: fav.has('library', l.id),
    name: l.name,
    purpose: l.purpose,
    notes: l.notes,
    status: l.status,
    npmUrl: l.npmUrl,
    githubUrl: l.githubUrl,
    docsUrl: l.docsUrl,
    installCmd: l.installCmd
  }))
}

export async function bookmarksSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'bookmarks'>> {
  return (await pageAll((q) => src.bookmarks.list(q))).map((b) => ({
    id: b.id,
    updatedAt: b.updatedAt,
    tags: tags.of(b.tags),
    favorite: fav.has('bookmark', b.id),
    openedAt: b.lastOpenedAt,
    title: b.title,
    url: b.url,
    kind: b.kind,
    description: b.description,
    siteName: b.siteName,
    status: b.status,
    reading: b.reading,
    progress: b.progress,
    rating: b.rating,
    notes: b.notes
  }))
}

export async function englishSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'english'>> {
  return (await pageAll((q) => src.english.list(q))).map((w) => ({
    id: w.id,
    updatedAt: w.updatedAt,
    tags: tags.of(w.tags),
    favorite: fav.has('word', w.id),
    term: w.term,
    translation: w.translation,
    kind: w.kind,
    transcription: w.transcription,
    example: w.example,
    exampleTranslation: w.exampleTranslation,
    context: w.context,
    notes: w.notes,
    stage: w.stage
  }))
}

export async function questionsSection(
  src: S,
  tags: TagNames,
  fav: Favorites
): Promise<SectionData<'questions'>> {
  return (await pageAll((q) => src.jobs.questions(q))).map((q) => ({
    id: q.id,
    updatedAt: q.updatedAt,
    tags: tags.of(q.tags),
    favorite: fav.has('question', q.id),
    category: q.category,
    topic: q.topic,
    question: q.question,
    answer: q.answer,
    lang: q.lang,
    difficulty: q.difficulty
  }))
}
