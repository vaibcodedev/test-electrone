import { describe, expect, it } from 'vitest'
import { saveModelOf } from '@shared/entity-types'
import { NO_SAVE, saveStateOf, savedWhen } from '@/lib/form/save-state'

const view = { changed: false, invalid: false, form: null }

describe('saveStateOf: the header of a record that saves itself', () => {
  it('nothing saved since opening', () => {
    expect(saveStateOf(view, NO_SAVE)).toEqual({ status: 'idle', savedAt: 0 })
  })
  it('an error comes first, then typing that has not landed, then a rejected save', () => {
    const last = { at: 5, failed: true }
    expect(saveStateOf({ ...view, invalid: true, changed: true }, last).status).toBe('invalid')
    expect(saveStateOf({ ...view, changed: true }, last).status).toBe('saving')
    expect(saveStateOf(view, last).status).toBe('failed')
    expect(saveStateOf(view, { at: 5, failed: false })).toEqual({ status: 'saved', savedAt: 5 })
  })
})

describe('savedWhen', () => {
  it('«щойно» within a minute (a save newer than the clock too), then the time', () => {
    expect(savedWhen(1000, 1000 + 59_000)).toBe('щойно')
    expect(savedWhen(2000, 1000)).toBe('щойно')
    expect(savedWhen(0, 120_000)).toMatch(/^о \d{2}:\d{2}$/)
  })
})

describe('saveModelOf', () => {
  it('explicit unless the type says auto', () => {
    expect(saveModelOf('problem')).toBe('auto')
    expect(saveModelOf('debt')).toBe('explicit')
    expect(saveModelOf(undefined)).toBe('explicit')
  })
})
