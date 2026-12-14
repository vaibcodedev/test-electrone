/**
 * Clients & projects: contacts, encrypted credentials, time tracking, payments and money math — each
 * part in its own file; this module owns the entity descriptors and wires the parts.
 * Money is always computed per project currency; overview groups by currency (no FX conversion).
 */
import { and, gte, isNull, lte } from 'drizzle-orm'
import type { ClientsApi, CredentialsApi, PaymentsApi, ProjectsApi, TimeApi } from '@shared/api'
import { FEED_COLOR, type CalendarItem } from '@shared/domain/calendar'
import {
  PROJECT_STATUS_LABEL,
  type BillingType,
  type ClientStatus,
  type Currency,
  type ProjectStatus
} from '@shared/domain/crm'
import { fmtMoney } from '@shared/money'
import { clients, projects } from '../../db/schema'
import type { Orm } from '../../db/client'
import { SoftRepository } from '../../core/soft-repository'
import type { EntityDescriptor } from '../../core/registry'
import type { ModuleContext } from '../context'
import type { SecretClipboard } from '../../services/secret-clipboard'
import type { SshLauncher } from '../../system/ssh-terminal'
import { Clients } from './clients'
import { Credentials } from './credentials'
import { Payments } from './payments'
import { Projects } from './projects'
import { CrmSummaries } from './summaries'
import { clientImpact, projectImpact } from './delete-impact'
import { TimeTracker, type CrmTimer } from './time'
import { type ClientRepo, type ProjectRepo } from './shared'

export class CrmModule {
  readonly descriptors: EntityDescriptor[]
  readonly clientRepo: ClientRepo
  readonly projectRepo: ProjectRepo
  private readonly summaries: CrmSummaries
  private readonly credentials: Credentials
  private readonly time: TimeTracker
  private readonly payments: Payments
  private readonly clients: Clients
  private readonly projects: Projects

  /**
   * `timer` — the app-wide timer (CRM time is its records on projects); `clipboard` — where «Скопіювати» puts a
   * secret (cleared after 30 s); `terminal` — opens ssh for «Відкрити в терміналі». Tests may leave the last two out.
   */
  constructor(
    private readonly m: ModuleContext,
    timer: CrmTimer,
    clipboard?: SecretClipboard,
    terminal?: SshLauncher
  ) {
    this.credentials = new Credentials(m, clipboard, terminal)
    // Accesses are found through their owner: names, hosts and services join its text, secrets never do.
    const client: EntityDescriptor = {
      type: 'client',
      table: clients,
      searchDoc: (r) => ({
        title: r.name,
        body: `${r.company}\n${r.email}\n${r.phone}\n${r.messenger}\n${r.website}\n${r.notes}`,
        // Credentials' labels and hosts: found by Ctrl+K, never sent to an AI provider with the record.
        indexOnly: this.credentials.searchText({ clientId: r.id })
      }),
      summary: (r) => ({ title: r.name, subtitle: r.company || undefined }),
      // Its own accesses go with it for good; the projects stay without it (so do their accesses).
      deleteImpact: (ids) => clientImpact(m.db.orm, ids)
    }
    const project: EntityDescriptor = {
      type: 'project',
      table: projects,
      searchDoc: (r) => ({
        title: r.title,
        body: `${r.description}\n${r.repoUrl}\n${r.stagingUrl}\n${r.prodUrl}`,
        indexOnly: this.credentials.searchText({ projectId: r.id })
      }),
      summary: (r) => ({
        title: r.title,
        subtitle: PROJECT_STATUS_LABEL[r.status as ProjectStatus]
      }),
      deleteImpact: (ids) => projectImpact(m.db.orm, ids)
    }
    this.descriptors = [client, project]
    this.clientRepo = new SoftRepository(m.repo, client, (r, tags) => ({
      ...r,
      status: r.status as ClientStatus,
      currency: r.currency as Currency,
      defaultBilling: r.defaultBilling as BillingType,
      tags
    }))
    this.projectRepo = new SoftRepository(m.repo, project, (r, tags) => ({
      ...r,
      status: r.status as ProjectStatus,
      billing: r.billing as BillingType,
      currency: r.currency as Currency,
      tags
    }))
    this.summaries = new CrmSummaries(m, this.projectRepo, timer)
    this.time = new TimeTracker(m, this.projectRepo, timer)
    this.payments = new Payments(m, this.projectRepo)
    this.clients = new Clients(this.clientRepo, this.projectRepo, this.summaries, this.credentials)
    this.projects = new Projects(
      m,
      this.projectRepo,
      this.clientRepo,
      this.summaries,
      this.credentials,
      this.time
    )
  }

  private get db(): Orm {
    return this.m.db.orm
  }

  /** Active projects, most recently touched first — the tray's «start timer» list. */
  recentActiveProjects(limit?: number): { id: string; title: string }[] {
    return this.time.recentActiveProjects(limit)
  }

  /** Re-indexes every client / project that has accesses (their names and hosts are part of its search text). */
  reindexCredentialOwners(): void {
    this.credentials.reindexAllOwners()
  }

  /** Calendar feed: payments due, project deadlines and the terms of accesses (API keys, domains). */
  calendarFeed(from: number, to: number): CalendarItem[] {
    const items: CalendarItem[] = this.payments.due(from, to).map((p) => ({
      key: `payment:${p.id}`,
      source: 'payment',
      ref: { type: 'project', id: p.projectId },
      title: `Оплата ${fmtMoney(p.amount, p.currency)} · ${p.projectTitle}`,
      startAt: p.dueAt!,
      endAt: null,
      allDay: true,
      color: FEED_COLOR.payment,
      done: p.status === 'paid' || p.status === 'cancelled'
    }))
    const deadlines = this.db
      .select({
        id: projects.id,
        title: projects.title,
        dueAt: projects.dueAt,
        status: projects.status,
        billing: projects.billing
      })
      .from(projects)
      .where(and(isNull(projects.deletedAt), gte(projects.dueAt, from), lte(projects.dueAt, to)))
      .all()
    for (const p of deadlines) {
      items.push({
        key: `project:${p.id}`,
        source: 'project',
        ref: { type: 'project', id: p.id },
        // A retainer's date is its end («Ретейнер до», often set by finishing it), not a deadline of work.
        title: `${p.billing === 'retainer' ? 'Ретейнер до' : 'Дедлайн'}: ${p.title}`,
        startAt: p.dueAt!,
        endAt: null,
        allDay: true,
        color: FEED_COLOR.project,
        done: p.status === 'done' || p.status === 'cancelled'
      })
    }
    items.push(...this.credentials.calendarFeed(from, to))
    return items
  }

  clientsApi(): ClientsApi {
    return this.clients.api()
  }

  projectsApi(): ProjectsApi {
    return this.projects.api()
  }

  credentialsApi(): CredentialsApi {
    return this.credentials.api()
  }

  timeApi(): TimeApi {
    return this.time.api()
  }

  paymentsApi(): PaymentsApi {
    return this.payments.api()
  }
}
