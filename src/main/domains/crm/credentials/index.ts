import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { CredentialsApi } from '@shared/api'
import {
  CLIPBOARD_CLEAR_SECONDS,
  connectionString,
  credentialCopySchema,
  credentialInputSchema,
  credentialPatchSchema,
  credentialSecretRefSchema,
  type CredentialSecretField
} from '@shared/domain/credentials'
import { parseOtpSecret } from '@shared/totp'
import { credentials, subscriptions } from '../../../db/schema'
import { newId, now, NotFoundError, UserError } from '../../../core/util'
import { totp } from '../../../core/totp'
import { idArg } from '../../context'
import { CredentialsStore } from './store'
import { withKind } from './stored'

/**
 * Logins of a client or project, by kind. The main secret (`secret`) and the extra ones (`secrets`) are encrypted
 * (SecretBox); list / details return only which ones are stored. A secret leaves main only through «Показати»
 * (reveal); «Скопіювати» puts it on the clipboard right here and clears it after 30 s; the 2FA key never leaves —
 * only its current code does. «Відкрити в терміналі» hands the terminal only the server's host, port, login and key
 * file path read here from the record — never a secret.
 */
export class Credentials extends CredentialsStore {
  api(): CredentialsApi {
    return {
      list: async (args) => {
        const { projectId, clientId } = z
          .object({ projectId: idArg.optional(), clientId: idArg.optional() })
          .parse(args ?? {})
        return this.forOwner({ projectIds: projectId ? [projectId] : undefined, clientId })
      },
      create: async (input) => {
        const data = credentialInputSchema.parse(withKind(input, 'account'))
        if (!data.projectId && !data.clientId)
          throw new UserError('Доступ має належати клієнту або проєкту')
        const ts = now()
        const row = this.db
          .insert(credentials)
          .values({
            label: data.label,
            ...this.write(data.kind, data as Record<string, unknown>),
            id: newId(),
            createdAt: ts,
            updatedAt: ts
          })
          .returning()
          .get()
        this.reindexOwner(row)
        return this.toCredential(row)
      },
      update: async (args) => {
        const raw = z.object({ id: idArg, patch: z.unknown() }).parse(args)
        const current = this.find(raw.id)
        const patch = credentialPatchSchema.parse(withKind(raw.patch, current.kind))
        // «Для»: an access moves between the client and its projects, but always belongs to someone.
        const projectId = patch.projectId !== undefined ? patch.projectId : current.projectId
        const clientId = patch.clientId !== undefined ? patch.clientId : current.clientId
        if (!projectId && !clientId) throw new UserError('Доступ має належати клієнту або проєкту')
        const row = this.db
          .update(credentials)
          .set({
            ...this.write(patch.kind, patch as Record<string, unknown>, current),
            updatedAt: now()
          })
          .where(eq(credentials.id, raw.id))
          .returning()
          .get()
        this.reindexOwner(current)
        if (row!.projectId !== current.projectId || row!.clientId !== current.clientId)
          this.reindexOwner(row!)
        return this.toCredential(row!)
      },
      remove: async (id) => {
        const row = this.db
          .select()
          .from(credentials)
          .where(eq(credentials.id, idArg.parse(id)))
          .get()
        if (!row) return
        this.db.delete(credentials).where(eq(credentials.id, row.id)).run()
        this.reindexOwner(row)
      },
      reveal: async (arg) => {
        const ref = credentialSecretRefSchema.parse(
          typeof arg === 'string' ? { id: arg, field: 'secret' } : arg
        )
        return this.secretValue(this.find(ref.id), ref.field)
      },
      copy: async (arg) => {
        const ref = credentialCopySchema.parse(arg)
        const row = this.find(ref.id)
        const value =
          ref.field === 'connectionWithPassword'
            ? connectionString(
                this.toCredential(row, new Map()),
                this.m.secrets.decrypt(row.secret)
              )
            : this.secretValue(row, ref.field)
        if (!value) throw new UserError('Цей секрет не збережено — копіювати нічого')
        if (!this.clipboard) throw new UserError('Буфер обміну зараз недоступний')
        await this.clipboard.copy(value, CLIPBOARD_CLEAR_SECONDS)
      },
      totp: async (id) => {
        const row = this.find(idArg.parse(id))
        const params = parseOtpSecret(this.secretsOf(row).totp ?? '')
        if (!params) throw new UserError('Для цього доступу 2FA не налаштовано')
        return totp(params)
      },
      openSsh: async (id) => {
        const row = this.find(idArg.parse(id))
        if (row.kind !== 'server')
          throw new UserError('Відкрити в терміналі можна лише доступ типу «Сервер»')
        if (!this.terminal) throw new UserError('Термінал зараз недоступний')
        // Only what the stored record says, read here — the renderer sends nothing but the id.
        const c = this.toCredential(row, new Map())
        await this.terminal.open({
          host: c.fields.host,
          port: c.fields.port,
          login: c.login,
          keyPath: c.fields.keyPath
        })
      },
      setPayment: async (args) => {
        const { id, subscriptionId } = z
          .object({ id: idArg, subscriptionId: idArg.nullable() })
          .parse(args)
        this.find(id)
        if (subscriptionId) {
          const sub = this.db
            .select({ id: subscriptions.id })
            .from(subscriptions)
            .where(eq(subscriptions.id, subscriptionId))
            .get()
          if (!sub) throw new NotFoundError('Регулярний платіж', subscriptionId)
        }
        // Only the link changes: the subscription itself stays in Finance either way.
        const row = this.db
          .update(credentials)
          .set({ subscriptionId, updatedAt: now() })
          .where(eq(credentials.id, id))
          .returning()
          .get()
        return this.toCredential(row!)
      }
    }
  }
}

export type CredentialCopyField = 'secret' | CredentialSecretField | { pair: string }
