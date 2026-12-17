import {
  finishName,
  settingsPatchSchema,
  tidyName,
  USER_NAME_MAX
} from '../../src/shared/domain/system'
/** Machine-level config outside the DB: seed ledger and once-a-day reminders survive a restart. */
import { describe, expect, it, vi } from 'vitest'
import * as fs from 'fs'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { ConfigStore, DEFAULT_SETTINGS } from '@main/core/config-store'
import { seedOnce } from '@main/core/seed-once'

vi.mock('electron', async () => (await import('./support/electron-mock')).electronMock)
vi.mock('fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('fs')>()
  return { ...actual, readFileSync: vi.fn(actual.readFileSync) }
})
vi.mock('@main/core/logger', async () => (await import('./support/electron-mock')).loggerMock)

const file = (): string => join(mkdtempSync(join(tmpdir(), 'vault-cfg-')), 'config.json')

describe('seedOnce', () => {
  it('seeds an empty table once; deleted seeds never come back', () => {
    const config = new ConfigStore(file())
    let seeded = 0
    seedOnce(
      config,
      'jobBoards',
      () => false,
      () => seeded++
    )
    seedOnce(
      config,
      'jobBoards',
      () => false,
      () => seeded++
    )
    expect(seeded).toBe(1)
  })

  it('a database that already has rows only gets marked', () => {
    const config = new ConfigStore(file())
    let seeded = 0
    seedOnce(
      config,
      'checklists',
      () => true,
      () => seeded++
    )
    expect(seeded).toBe(0)
    expect(config.isSeeded('checklists')).toBe(true)
  })
})

describe('persisted between launches', () => {
  it('the job reminder day and the seed ledger are read back from disk', () => {
    const path = file()
    const a = new ConfigStore(path)
    a.lastJobNudge = '2026-11-25'
    a.lastCardNudge = '2026-11-24'
    a.markSeeded('freelance')
    a.flush()
    const b = new ConfigStore(path)
    expect(b.lastJobNudge).toBe('2026-11-25')
    expect(b.lastCardNudge).toBe('2026-11-24')
    expect(b.isSeeded('freelance')).toBe(true)
  })

  it('sections of a newer Vault survive a write by this one («Попередні версії» and back)', () => {
    const path = file()
    const newer = { cloud: { worker: 'w', keys: [1, 2] }, futureFlag: true }
    writeFileSync(path, JSON.stringify({ settings: { backupKeep: 7 }, ...newer }))
    const a = new ConfigStore(path)
    a.lastJobNudge = '2026-12-01'
    a.flush()
    const written = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    expect(written).toMatchObject(newer)
    // What this version knows is its own: the read-back value wins, never the stale copy.
    expect(written.lastJobNudge).toBe('2026-12-01')
    expect(new ConfigStore(path).settings.backupKeep).toBe(7)
  })

  it('fields of a newer Vault inside known sections survive this one’s writes to them', () => {
    const path = file()
    const cloud = {
      accountId: '0123456789abcdef0123456789abcdef',
      scriptName: 'vault-phone-abcd1234',
      databaseName: 'vault-phone-abcd1234',
      databaseId: null,
      subdomain: null,
      uploaded: true,
      version: '1',
      region: 'weur'
    }
    writeFileSync(
      path,
      JSON.stringify({
        settings: { backupKeep: 7, newSetting: 'x', capturePort: -1 },
        phone: { enabled: true, newPhoneField: 3, cloud },
        ai: { future: { deep: [1] } },
        whatsNew: { seen: '1.0.0', badge: true }
      })
    )
    const a = new ConfigStore(path)
    a.updatePhone({ lastSize: 10 })
    a.setSection('whatsNew', { ...a.section('whatsNew'), seen: '1.0.1' })
    a.updateSettings({ backupKeep: 8 })
    a.flush()
    const written = JSON.parse(readFileSync(path, 'utf8')) as Record<
      string,
      Record<string, unknown>
    >
    expect(written.phone).toMatchObject({
      newPhoneField: 3,
      lastSize: 10,
      cloud: { region: 'weur' }
    })
    expect(written.ai).toMatchObject({ future: { deep: [1] } })
    expect(written.whatsNew).toMatchObject({ seen: '1.0.1', badge: true })
    // A known field with a bad value stays reset; only unknown ones are kept.
    expect(written.settings).toMatchObject({ backupKeep: 8, newSetting: 'x' })
    expect(written.settings.capturePort).toBe(DEFAULT_SETTINGS.capturePort)
    // What this version reads never includes them.
    expect(a.phone).not.toHaveProperty('newPhoneField')

    // «Від’єднати»: the gone storage takes its unknown fields along, a new one starts clean.
    const b = new ConfigStore(path)
    b.updatePhone({ cloud: null })
    b.flush()
    b.updatePhone({ cloud: { ...cloud, accountId: 'f'.repeat(32) } })
    b.flush()
    const again = JSON.parse(readFileSync(path, 'utf8')) as Record<string, Record<string, unknown>>
    expect(again.phone.cloud).not.toHaveProperty('region')
    expect(again.phone).toMatchObject({ newPhoneField: 3 })
  })
})

describe('a damaged config file', () => {
  it('one invalid setting resets only itself, the others are kept', () => {
    const path = file()
    writeFileSync(
      path,
      JSON.stringify({ settings: { backupKeep: 0, quickAddShortcut: 'Ctrl+Alt+V' } })
    )
    const config = new ConfigStore(path)
    expect(config.settings.quickAddShortcut).toBe('Ctrl+Alt+V')
    expect(config.settings.backupKeep).toBe(DEFAULT_SETTINGS.backupKeep)
  })

  it('a config from before «Папка для копій» works unchanged; the folder is not a setting', () => {
    const path = file()
    writeFileSync(path, JSON.stringify({ settings: { backupKeep: 7 }, lastBackupAt: 5 }))
    const config = new ConfigStore(path)
    expect(config.settings.backupKeep).toBe(7)
    expect(config.settings.backupFolderKeep).toBe(10)
    expect(config.backupFolder.path).toBeNull()
    // A renderer patch can't point rotation anywhere: the key is not in the settings schema.
    config.updateSettings({ path: 'C:\\Windows' } as never)
    expect(config.backupFolder.path).toBeNull()
    writeFileSync(path, JSON.stringify({ backupFolder: { path: 42, machineId: 'a1b2c3d4' } }))
    const damaged = new ConfigStore(path)
    expect(damaged.backupFolder).toMatchObject({ path: null, machineId: 'a1b2c3d4' })
  })

  it('unreadable JSON is kept aside before the defaults overwrite it', () => {
    const path = file()
    writeFileSync(path, '{ "secrets": { "capture": "abc" ')
    const config = new ConfigStore(path)
    expect(config.settings).toEqual(DEFAULT_SETTINGS)
    expect(readdirSync(dirname(path)).some((f) => f.startsWith('config.json.broken-'))).toBe(true)
  })

  it.each([['null'], ['[]'], ['42']])(
    'valid JSON that is not an object (%s) starts from defaults and is kept aside',
    (text) => {
      const path = file()
      writeFileSync(path, text)
      const config = new ConfigStore(path)
      expect(config.settings).toEqual(DEFAULT_SETTINGS)
      expect(readdirSync(dirname(path)).some((f) => f.startsWith('config.json.broken-'))).toBe(true)
    }
  )

  it('a file locked at start is never overwritten: the keys in it survive', () => {
    const path = file()
    const original = JSON.stringify({ secrets: { github: 'encrypted' }, seeded: ['jobBoards'] })
    writeFileSync(path, original)
    const busy = Object.assign(new Error('EBUSY: resource busy or locked'), { code: 'EBUSY' })
    const read = vi.mocked(fs.readFileSync)
    read.mockImplementationOnce(() => {
      throw busy
    })
    read.mockImplementationOnce(() => {
      throw busy
    })
    const config = new ConfigStore(path)
    expect(config.settings).toEqual(DEFAULT_SETTINGS)
    config.updateSettings({ userName: 'Олена' })
    config.flush()
    expect(readFileSync(path, 'utf8')).toBe(original)
    expect(readdirSync(dirname(path)).some((f) => f.startsWith('config.json.broken-'))).toBe(false)
  })

  it('a file locked for a moment is read on the second try', () => {
    const path = file()
    writeFileSync(path, JSON.stringify({ settings: { userName: 'Олена' } }))
    vi.mocked(fs.readFileSync).mockImplementationOnce(() => {
      throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' })
    })
    expect(new ConfigStore(path).settings.userName).toBe('Олена')
  })
})

describe('«Як до вас звертатися»', () => {
  it('keeps real names and drops repeated separators and other symbols', () => {
    for (const name of ['Анна-Марія', 'Мар’яна', "O'Connor", 'J. R.', 'Коля 2', '李 小龙'])
      expect(finishName(name)).toBe(name)
    expect(finishName('вввв---------')).toBe('вввв')
    expect(finishName('  -.Коля  --  Петро!!! 😀')).toBe('Коля Петро')
    expect(finishName('Коля___<b>')).toBe('Коляb')
    expect(finishName('---')).toBe('')
    // While typing, one separator at the end stays: the next letter may follow it.
    expect(tidyName('Анна--')).toBe('Анна-')
    expect(settingsPatchSchema.safeParse({ userName: 'a--b' }).success).toBe(false)
    expect(settingsPatchSchema.safeParse({ userName: '' }).success).toBe(true)
  })

  it('a name stored before the limit was lowered is kept, only a new change must fit', () => {
    const path = file()
    const long = 'о'.repeat(USER_NAME_MAX + 20)
    writeFileSync(path, JSON.stringify({ settings: { userName: long } }))
    expect(new ConfigStore(path).settings.userName).toBe(long)
    expect(settingsPatchSchema.safeParse({ userName: long }).success).toBe(false)
    expect(settingsPatchSchema.safeParse({ theme: 'dark' }).data).toEqual({ theme: 'dark' })
  })
})

describe('«Налаштування → Меню» in config.json', () => {
  it('an older config without the keys shows every section', () => {
    const path = file()
    writeFileSync(path, JSON.stringify({ settings: { userName: 'Олена' } }))
    const config = new ConfigStore(path)
    expect(config.settings.hiddenNavHubs).toEqual([])
    expect(config.settings.hiddenNavItems).toEqual([])
  })

  it('a broken list resets only itself', () => {
    const path = file()
    writeFileSync(
      path,
      JSON.stringify({
        settings: { hiddenNavHubs: 'x', hiddenNavItems: ['/jobs/stats'], theme: 'dark' }
      })
    )
    const config = new ConfigStore(path)
    expect(config.settings.hiddenNavHubs).toEqual([])
    expect(config.settings.hiddenNavItems).toEqual(['/jobs/stats'])
    expect(config.settings.theme).toBe('dark')
  })

  it('a section hidden under its older path stays hidden (/fixes → /problems)', () => {
    const path = file()
    writeFileSync(
      path,
      JSON.stringify({ settings: { hiddenNavItems: ['/fixes', '/review', '/problems'] } })
    )
    expect(new ConfigStore(path).settings.hiddenNavItems).toEqual(['/problems', '/review'])
  })

  it('hidden sections are saved and read back', () => {
    const path = file()
    const config = new ConfigStore(path)
    config.updateSettings({ hiddenNavHubs: ['jobs'] })
    config.flush()
    const again = new ConfigStore(path)
    expect(again.settings.hiddenNavHubs).toEqual(['jobs'])
    expect(again.settings.hiddenNavItems).toEqual([])
  })
})
