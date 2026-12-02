// Credential kinds and their constants.

export const CREDENTIAL_KINDS = [
  'account',
  'server',
  'database',
  'ftp',
  'apiKey',
  'hosting',
  'mail',
  'other'
] as const

export type CredentialKind = (typeof CREDENTIAL_KINDS)[number]

export const CREDENTIAL_KIND_LABEL: Record<CredentialKind, string> = {
  account: 'Обліковий запис',
  server: 'Сервер',
  database: 'База даних',
  ftp: 'FTP / SFTP',
  apiKey: 'API-ключ',
  hosting: 'Хостинг / домен',
  mail: 'Пошта',
  other: 'Інше'
}

/** What the kind is for, under its name in the «+ Доступ» picker. */
export const CREDENTIAL_KIND_HINT: Record<CredentialKind, string> = {
  account: 'Сайт, адмінка, сервіс',
  server: 'SSH, VPS',
  database: 'PostgreSQL, MySQL, MongoDB…',
  ftp: 'Файли на сервері',
  apiKey: 'Токен сервісу',
  hosting: 'Панель і домен',
  mail: 'SMTP / IMAP',
  other: 'Свої поля'
}

export const DB_ENGINES = ['postgresql', 'mysql', 'mariadb', 'mongodb', 'redis', 'mssql'] as const

export type DbEngine = (typeof DB_ENGINES)[number]

export const DB_ENGINE_LABEL: Record<DbEngine, string> = {
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
  mariadb: 'MariaDB',
  mongodb: 'MongoDB',
  redis: 'Redis',
  mssql: 'SQL Server'
}

export const DB_DEFAULT_PORT: Record<DbEngine, number> = {
  postgresql: 5432,
  mysql: 3306,
  mariadb: 3306,
  mongodb: 27017,
  redis: 6379,
  mssql: 1433
}

export const FTP_PROTOCOLS = ['sftp', 'ftps', 'ftp'] as const

export type FtpProtocol = (typeof FTP_PROTOCOLS)[number]

export const FTP_DEFAULT_PORT: Record<FtpProtocol, number> = { sftp: 22, ftps: 21, ftp: 21 }

export const MAIL_SECURITY = ['ssl', 'starttls', 'none'] as const

export type MailSecurity = (typeof MAIL_SECURITY)[number]

export const MAIL_SECURITY_LABEL: Record<MailSecurity, string> = {
  ssl: 'SSL/TLS',
  starttls: 'STARTTLS',
  none: 'Без шифрування'
}

export const MAIL_DEFAULT_PORTS: Record<MailSecurity, { smtp: number; imap: number }> = {
  ssl: { smtp: 465, imap: 993 },
  starttls: { smtp: 587, imap: 143 },
  none: { smtp: 25, imap: 143 }
}

export const SSH_DEFAULT_PORT = 22

/** Extra secrets, stored encrypted in `secrets`; never returned by list, exported, logged or sent to the AI. */
export const CREDENTIAL_SECRET_FIELDS = ['totp', 'backupCodes', 'privateKey', 'passphrase'] as const

export type CredentialSecretField = (typeof CREDENTIAL_SECRET_FIELDS)[number]

/** Keys that are table columns, not `fields`. `secret` is the main password / key / token. */
export const CREDENTIAL_COLUMNS = [
  'projectId',
  'clientId',
  'label',
  'url',
  'login',
  'secret',
  'notes'
] as const

export const HOST_ERROR = 'Вкажіть домен або IP — без пробілів і без https://'

/** A domain or IP as a host field takes it: no spaces, no scheme, no path. Empty passes (optional field). */
export const isLikelyHost = (v: string): boolean =>
  !/\s/.test(v) && !v.includes('://') && !v.includes('/')
