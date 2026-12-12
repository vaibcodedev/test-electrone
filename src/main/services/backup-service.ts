import { BrowserWindow } from 'electron'
import { z } from 'zod'
import type { BackupApi } from '@shared/api'
import { EXPORT_FORMATS } from '@shared/domain/system'
import type { ExportService } from './export-service'
import { BackupFolderSync } from './backup-folder-sync'

/** One-file backups (DB + files folder in a zip), daily auto-backup with rotation, restore. */
export class BackupService extends BackupFolderSync {
  stop(): void {
    if (this.timer) clearInterval(this.timer)
  }

  protected parent(): BrowserWindow {
    return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
  }

  api(exporter: ExportService): BackupApi {
    return {
      list: async () => this.list(),
      create: async (args) => this.create(z.object({ saveAs: z.boolean() }).parse(args)),
      restore: async (args) =>
        this.restore(z.object({ path: z.string().optional() }).parse(args ?? {}).path),
      secretsNotice: async () => this.config.restoreSecretsNotice,
      dismissSecretsNotice: async () => {
        this.config.restoreSecretsNotice = false
      },
      folder: async () => this.folderInfo(),
      chooseFolder: () => this.chooseFolder(),
      resetFolder: async () => this.resetFolder(),
      openFolder: () => this.openFolder(),
      export: async (format) => exporter.export(z.enum(EXPORT_FORMATS).parse(format))
    }
  }
}

export { collectFiles } from './backup-shared'
