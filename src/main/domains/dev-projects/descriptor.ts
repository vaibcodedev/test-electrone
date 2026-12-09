import { devProjects } from '../../db/schema'
import type { EntityDescriptor } from '../../core/registry'

const folderName = (path: string): string => path.split(/[\\/]/).filter(Boolean).pop() ?? path

/**
 * A local project in the registry: found by Ctrl+K (by name, notes and folder path), linked with «Зв’язати», pinned,
 * mentioned with «[[». Never shown to an AI provider: notes hold env variables and accesses, the path the disk layout.
 * «Прибрати з Vault» purges it at once (TrashService.purge: time, links, tags, pins, index); `onPurge` stops its scripts.
 */
export function devProjectDescriptor(onPurge: (id: string) => void): EntityDescriptor {
  return {
    type: 'devProject',
    table: devProjects,
    searchDoc: (r) => ({ title: r.name, body: r.notes, indexOnly: r.path }),
    summary: (r) => ({ title: r.name, subtitle: folderName(String(r.path)) }),
    systemFields: ['lastOpenedAt', 'depsReport'],
    aiPrivate: true,
    onPurge: (r) => onPurge(r.id)
  }
}
