/**
 * CRM: clients, projects, time tracking and payments. Credentials (by kind, encrypted with the OS keychain)
 * live in shared/domain/credentials and are re-exported here.
 */

export * from './billing'
export * from './clients'
export * from './projects'
export * from './work'
export * from '../credentials'
