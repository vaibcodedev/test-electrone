/**
 * Sections of config.json that one service owns and replaces whole (ConfigStore.section / setSection), each checked by
 * its schema: «Що нового» and what the Chrome extension last said about itself.
 */
import { z } from 'zod'

const VERSION = z.string().max(64).nullable()

/** «Що нового» (services/whats-new): the version whose notes were seen, and what the last update brought. */
export const whatsNewConfigSchema = z.object({
  /** The dialog was closed on this version; null — a config from before «Що нового». */
  seen: VERSION,
  /** The version seen before the last update: the dialog lists every release since it. */
  from: VERSION,
  /** The version the last update came to (its steps are counted once, not on every start). */
  updatedTo: VERSION,
  updatedAt: z.number().nullable(),
  /** That update needed the storage for the phone / the Chrome extension updated. */
  phone: z.boolean(),
  extension: z.boolean()
})

export type WhatsNewConfig = z.infer<typeof whatsNewConfigSchema>

export const NO_WHATS_NEW: WhatsNewConfig = {
  seen: null,
  from: null,
  updatedTo: null,
  updatedAt: null,
  phone: false,
  extension: false
}

/** A manifest version: 1–4 dot-separated integers. */
export const EXTENSION_VERSION_RE = /^\d{1,5}(\.\d{1,5}){0,3}$/

const EXTENSION_VERSION = z.string().regex(EXTENSION_VERSION_RE).nullable()

/**
 * The extension that talked to Vault last (capture server): its version (`X-Vault-Extension`; null — a popup from
 * before it said so) and the version it reloaded itself for, against the folder's version `target` at that time.
 * `legacyPings` — /ping of such an old popup while the folder held `target`: a second one means its reload did not
 * pick the new files up (Chrome loads it from another folder).
 */
const extensionReportSchema = z.object({
  version: EXTENSION_VERSION,
  reloadedFor: EXTENSION_VERSION,
  target: EXTENSION_VERSION,
  legacyPings: z.number().int().min(0).max(99),
  at: z.number()
})

/** One copy of the extension's id for itself (`X-Vault-Extension-Instance`). */
export const EXTENSION_INSTANCE_RE = /^[A-Za-z0-9_-]{8,64}$/

/** Copies of the extension kept apart at most (the oldest report goes first). */
export const EXTENSION_INSTANCES_MAX = 8

/**
 * `instances` — each copy that names itself (Chrome and Edge, a second profile: the same extension id, one folder) with
 * its own last report, so they never take turns over one record. The fields above stay the last report of any copy
 * (what an older Vault reads). Added later: absent in older configs.
 */
export const extensionSeenSchema = extensionReportSchema.extend({
  instances: z
    .record(z.string().regex(EXTENSION_INSTANCE_RE), extensionReportSchema)
    .refine((r) => Object.keys(r).length <= EXTENSION_INSTANCES_MAX)
    .optional()
})

export type ExtensionReport = z.infer<typeof extensionReportSchema>
export type ExtensionSeen = z.infer<typeof extensionSeenSchema>

export const OWNED_SECTIONS = {
  whatsNew: whatsNewConfigSchema,
  extensionSeen: extensionSeenSchema.nullable()
}

export type OwnedSection = keyof typeof OWNED_SECTIONS

/** A section read back from the file; one that does not parse (a hand edit, an older build) is its default. */
export function readOwned(raw: Record<string, unknown>): {
  whatsNew: WhatsNewConfig
  extensionSeen: ExtensionSeen | null
} {
  return {
    whatsNew: whatsNewConfigSchema.safeParse(raw.whatsNew).data ?? { ...NO_WHATS_NEW },
    extensionSeen: extensionSeenSchema.safeParse(raw.extensionSeen).data ?? null
  }
}
