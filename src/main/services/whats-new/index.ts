/**
 * «Що нового»: once after an update of Vault (never after a fresh install) the dialog lists the notes of every release
 * since the version seen last (shared/domain/whats-new/notes.ts) and the steps the update brings for the features the
 * person uses — each ticked by Vault itself (actions.ts). Closing it marks the version seen; it reopens from the guide
 * and the settings. Automated runs and «Тестовий режим» never see an update unless a run pretends one
 * (VAULT_SNAP_WHATS_NEW: the version to pretend Vault came from).
 */
import type { PhoneStatus } from '@shared/domain/phone/status'
import {
  compareVersions,
  notesSince,
  type AfterUpdateAction,
  type WhatsNewState
} from '@shared/domain/whats-new'
import type { ExtensionSeen, WhatsNewConfig } from '../../core/config-sections'
import { now as clock } from '../../core/util'
import { extensionAction, extensionNeedsUpdate, phoneAction } from './actions'

/**
 * A config from before «Що нового» keeps no version: whoever updates from such a build comes from 0.1.0-beta.91 or
 * older (the last published release without it).
 */
export const LEGACY_SEEN = '0.1.0-beta.91'

/** A step that waits for the person (open the extension) stops being counted on the plate after this long. */
export const WAITING_COUNTS_MS = 14 * 24 * 3600_000

export interface WhatsNewStore {
  readonly fresh: boolean
  section(key: 'whatsNew'): WhatsNewConfig
  section(key: 'extensionSeen'): ExtensionSeen | null
  setSection(key: 'whatsNew', value: WhatsNewConfig): void
  readonly captureClients: readonly unknown[]
}

export interface WhatsNewPretend {
  from: string
  actions?: AfterUpdateAction[]
}

/** VAULT_SNAP_WHATS_NEW: a version, or JSON `{ from, actions }`; anything else is ignored. */
export function parsePretend(raw: string | undefined): WhatsNewPretend | null {
  if (!raw) return null
  if (!raw.trim().startsWith('{')) return { from: raw.trim() }
  try {
    const v = JSON.parse(raw) as Partial<WhatsNewPretend>
    return typeof v.from === 'string' ? { from: v.from, actions: v.actions } : null
  } catch {
    return null
  }
}

export interface WhatsNewDeps {
  store: WhatsNewStore
  version: string
  /** No update is ever noticed here (automated runs, «Тестовий режим»): the version is only remembered. */
  quiet: boolean
  /**
   * Pretend Vault was updated from `from` (screenshots, e2e of an unpackaged build: VAULT_SNAP_WHATS_NEW), with these
   * steps instead of the real ones when given; null — no.
   */
  pretend: WhatsNewPretend | null
  phone: () => PhoneStatus
  /** The extension Vault ships (`shipped`) and the one in the folder Chrome loads now (`target`). */
  extension: () => { shipped: string | null; target: string | null }
  emit: (state: WhatsNewState) => void
  now?: () => number
}

export class WhatsNewService {
  private readonly now: () => number

  constructor(private readonly deps: WhatsNewDeps) {
    this.now = deps.now ?? clock
  }

  private get cfg(): WhatsNewConfig {
    return this.deps.store.section('whatsNew')
  }

  private save(patch: Partial<WhatsNewConfig>): void {
    this.deps.store.setSection('whatsNew', { ...this.cfg, ...patch })
  }

  /** On start, before the phone's automatic update runs: notices an update and what it needs. */
  start(): void {
    const { version, quiet, pretend, store } = this.deps
    const cfg = this.cfg
    if (pretend) return this.noticeUpdate(pretend.from)
    if (quiet || store.fresh) {
      if (cfg.seen !== version) this.save({ seen: version, from: null })
      return
    }
    const seen = cfg.seen ?? LEGACY_SEEN
    const order = compareVersions(version, seen)
    // An older build started on this config: nothing is new, the dialog will not open for it.
    if (order < 0) this.save({ seen: version })
    else if (order > 0 && cfg.updatedTo !== version) this.noticeUpdate(seen)
  }

  private noticeUpdate(from: string): void {
    const ext = this.deps.extension()
    const cloud = this.deps.phone().cloud
    this.save({
      // Another update before the dialog was closed: the list still starts at the version seen last.
      from: this.cfg.seen === null || this.deps.pretend ? from : this.cfg.seen,
      seen: this.deps.pretend ? from : this.cfg.seen,
      updatedTo: this.deps.version,
      updatedAt: this.now(),
      phone: cloud.state === 'ready' && cloud.updateAvailable,
      extension: extensionNeedsUpdate(
        ext.shipped,
        this.deps.store.section('extensionSeen'),
        this.deps.store.captureClients.length,
        this.now()
      )
    })
  }

  private actions(cfg: WhatsNewConfig): AfterUpdateAction[] {
    if (cfg.updatedTo !== this.deps.version) return []
    if (this.deps.pretend?.actions) return this.deps.pretend.actions
    const list: (AfterUpdateAction | null)[] = [
      cfg.phone ? phoneAction(this.deps.phone().cloud) : null,
      cfg.extension
        ? extensionAction(this.deps.extension().target, this.deps.store.section('extensionSeen'))
        : null
    ]
    return list.filter((a): a is AfterUpdateAction => a !== null)
  }

  state(): WhatsNewState {
    const cfg = this.cfg
    const { version } = this.deps
    const actions = this.actions(cfg)
    const recent = this.now() - (cfg.updatedAt ?? 0) < WAITING_COUNTS_MS
    const pending = actions.filter(
      (a) => a.state === 'action' || (a.state === 'waiting' && recent)
    ).length
    const unseen = cfg.seen !== version && cfg.updatedTo === version
    return {
      version,
      open: unseen && (notesSince(cfg.from).length > 0 || actions.length > 0),
      from: cfg.from,
      actions,
      pending
    }
  }

  /** The dialog was closed: this version is seen, it does not open by itself again. */
  dismiss(): WhatsNewState {
    if (this.cfg.seen !== this.deps.version) this.save({ seen: this.deps.version })
    return this.changed()
  }

  /** Something a step depends on changed (the extension reported itself): the windows read the state again. */
  changed(): WhatsNewState {
    const state = this.state()
    this.deps.emit(state)
    return state
  }
}
