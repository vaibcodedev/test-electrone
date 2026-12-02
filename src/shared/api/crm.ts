/** Clients, projects, credentials, time and payments. */

import type {
  ClientDetails,
  ClientInput,
  ClientPatch,
  ClientSummary,
  CrmOverview,
  Credential,
  CredentialCopy,
  CredentialInput,
  CredentialPatch,
  CredentialSecretRef,
  Payment,
  PaymentInput,
  PaymentPatch,
  ProjectDetails,
  ProjectInput,
  ProjectListQuery,
  ProjectPatch,
  ProjectSummary,
  RunningTimer,
  TimeEntry,
  TimeEntryInput,
  TimeEntryPatch,
  ClientListQuery
} from '../domain/crm'
import type { CrudApi } from './common'

export interface ClientsApi extends CrudApi<
  ClientSummary,
  ClientInput,
  ClientPatch,
  ClientListQuery
> {
  details(id: string): Promise<ClientDetails | null>
}

export interface ProjectsApi extends CrudApi<
  ProjectSummary,
  ProjectInput,
  ProjectPatch,
  ProjectListQuery
> {
  details(id: string): Promise<ProjectDetails | null>
  overview(): Promise<CrmOverview>
}

export interface CredentialsApi {
  list(args: { projectId?: string; clientId?: string }): Promise<Credential[]>
  create(input: CredentialInput): Promise<Credential>
  update(args: { id: string; patch: CredentialPatch }): Promise<Credential>
  remove(id: string): Promise<void>
  /** Decrypts one secret (the main one for a bare id) for «Показати». Never cached in the renderer. */
  reveal(arg: string | CredentialSecretRef): Promise<string>
  /** Copies a secret (or the DB string with the password) in main; cleared after 30 s if still on the clipboard. */
  copy(arg: CredentialCopy): Promise<void>
  /** The current 2FA code and when it expires — never the key. */
  totp(id: string): Promise<{ code: string; expiresAt: number; period: number }>
  /**
   * «Відкрити в терміналі» for a server: main reads host, port, login and key file from the record, checks them
   * and opens a terminal window with ssh (Windows only). The password is typed there — no secret is passed.
   */
  openSsh(id: string): Promise<void>
  /** Links the Finance subscription that pays for it; null unlinks (the subscription stays in Finance). */
  setPayment(args: { id: string; subscriptionId: string | null }): Promise<Credential>
}

export interface TimeApi {
  list(args: { projectId?: string; from?: number; to?: number }): Promise<TimeEntry[]>
  running(): Promise<RunningTimer | null>
  start(args: { projectId: string; description?: string }): Promise<RunningTimer>
  stop(): Promise<TimeEntry | null>
  create(input: TimeEntryInput): Promise<TimeEntry>
  update(args: { id: string; patch: TimeEntryPatch }): Promise<TimeEntry>
  remove(id: string): Promise<void>
}

export interface PaymentsApi {
  list(args: { projectId?: string }): Promise<Payment[]>
  create(input: PaymentInput): Promise<Payment>
  update(args: { id: string; patch: PaymentPatch }): Promise<Payment>
  remove(id: string): Promise<void>
}
