/**
 * Credentials by kind: a server, a database, an API key… each with its own fields. One table: the
 * columns of the first version (label, url, login, secret, notes) keep their meaning for every kind, the kind's
 * other non-secret fields live in `fields` (JSON), the extra secrets in `secrets` (encrypted JSON). Which key goes
 * where is read from the kind's schema below — the single source for main and the forms.
 */

export {
  CREDENTIAL_KINDS,
  CREDENTIAL_KIND_LABEL,
  CREDENTIAL_KIND_HINT,
  DB_ENGINES,
  DB_ENGINE_LABEL,
  DB_DEFAULT_PORT,
  FTP_PROTOCOLS,
  FTP_DEFAULT_PORT,
  MAIL_SECURITY,
  MAIL_SECURITY_LABEL,
  MAIL_DEFAULT_PORTS,
  SSH_DEFAULT_PORT,
  CREDENTIAL_SECRET_FIELDS,
  CREDENTIAL_COLUMNS,
  HOST_ERROR,
  isLikelyHost
} from './kinds'
export type {
  CredentialKind,
  DbEngine,
  FtpProtocol,
  MailSecurity,
  CredentialSecretField
} from './kinds'
export {
  serverPort,
  sshCommand,
  connectionString,
  ftpAddress,
  credentialMainLine,
  credentialSearchText
} from './lines'
export {
  isColumnKey,
  isSecretKey,
  kindFieldKeys,
  kindSecretKeys,
  kindHas,
  credentialSecretRefSchema,
  credentialCopySchema,
  CLIPBOARD_CLEAR_SECONDS
} from './model'
export type {
  CredentialPair,
  CredentialFields,
  CredentialPayment,
  Credential,
  CredentialSecretRef,
  CredentialCopy
} from './model'
export {
  credentialPairSchema,
  credentialSchemas,
  credentialInputSchema,
  credentialPatchSchema
} from './schemas'
export type {
  CredentialPairInput,
  CredentialInput,
  CredentialKindInput,
  CredentialPatch
} from './schemas'
