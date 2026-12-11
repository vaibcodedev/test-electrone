import { type ReactElement } from 'react'
import {
  DB_DEFAULT_PORT,
  FTP_DEFAULT_PORT,
  MAIL_DEFAULT_PORTS,
  serverPort,
  sshCommand,
  type Credential,
  type CredentialSecretRef
} from '@shared/domain/credentials'
import { PlainCell } from '../plain-cell'
import { SecretCell } from '../secret-cell'
import { TotpCell } from '../totp-cell'

/** The field rows of the kind, in reading order; empty ones aren't drawn («—» looked like data). */
export function cellsOf(item: Credential): ReactElement[] {
  const f = item.fields
  const cells: ReactElement[] = []
  const plain = (label: string, value: string | number | null | undefined): void => {
    if (value === null || value === undefined || value === '') return
    cells.push(<PlainCell key={`p:${label}`} label={label} value={String(value)} />)
  }
  const secret = (
    label: string,
    field: CredentialSecretRef['field'],
    multiline?: boolean
  ): void => {
    cells.push(
      <SecretCell
        key={`s:${label}`}
        label={label}
        secret={{ id: item.id, field }}
        multiline={multiline}
      />
    )
  }
  const has = (k: (typeof item.secretsSet)[number]): boolean => item.secretsSet.includes(k)
  const password = (label = 'Пароль'): void => {
    if (item.hasSecret) secret(label, 'secret')
  }
  switch (item.kind) {
    case 'account':
      // The login is the main line already (with its own «Скопіювати логін»).
      password()
      if (has('totp')) cells.push(<TotpCell key="totp" id={item.id} />)
      if (has('backupCodes')) secret('Резервні коди', 'backupCodes', true)
      break
    case 'server':
      plain('Хост', f.host)
      plain('Порт', serverPort(f))
      plain('Користувач', item.login)
      password()
      if (has('privateKey')) secret('SSH-ключ', 'privateKey', true)
      if (has('passphrase')) secret('Passphrase', 'passphrase')
      plain('Файл ключа', f.keyPath)
      // The provider is in the line under the name; the command is one copy away instead of a button of its own.
      if (f.host)
        cells.push(
          <PlainCell
            key="ssh"
            label="Команда SSH"
            value={sshCommand(item)}
            copyLabel="Скопіювати команду SSH"
            copied="Команду SSH скопійовано"
          />
        )
      break
    case 'database':
      plain('Хост', f.host)
      plain('Порт', f.port ?? DB_DEFAULT_PORT[f.engine ?? 'postgresql'])
      plain('База', f.database)
      plain('Користувач', item.login)
      password()
      break
    case 'ftp':
      plain('Хост', f.host)
      plain('Порт', f.port ?? FTP_DEFAULT_PORT[f.protocol ?? 'sftp'])
      plain('Користувач', item.login)
      password()
      plain('Папка', f.path)
      break
    case 'apiKey':
      // The service is the main line already (with its own «Скопіювати»).
      password('Ключ')
      plain('Права', f.scopes)
      break
    case 'hosting':
      plain('Домен', f.domain)
      plain('Логін', item.login)
      password()
      break
    case 'mail': {
      const ports = MAIL_DEFAULT_PORTS[f.security ?? 'ssl']
      plain('Сервер', f.host)
      plain('Порт SMTP', f.smtpPort ?? ports.smtp)
      plain('Порт IMAP', f.imapPort ?? ports.imap)
      plain('Користувач', item.login)
      password()
      break
    }
    case 'other':
      for (const p of f.pairs ?? []) {
        if (p.secret) {
          if (p.hasValue) secret(p.name, { pair: p.name })
        } else plain(p.name, p.value)
      }
      break
  }
  return cells
}
