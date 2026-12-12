export type CredentialOwner = { projectId: string } | { clientId: string }

/**
 * The client page: an access belongs to the whole client or to one of its projects («Належить до»). Each is stored once,
 * with its owner, and can move between them.
 */
export interface OwnerChoice {
  clientId: string
  projects: { id: string; title: string }[]
}

/** A record's platform while the list loads, once found, or once deleted (usePlatformPresence). */
export type PlatformPresence = 'loading' | 'known' | 'gone'
