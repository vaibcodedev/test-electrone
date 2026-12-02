/** The app-wide timer (namespace `timer`): one running timer on any record of a timer type. */

import type {
  ActiveTimer,
  TimeListQuery,
  TimeRecord,
  TimeRecordInput,
  TimeRecordPatch,
  TimerStart,
  TimerTarget,
  TimeSummary
} from '../domain/time'

export interface TimerApi {
  /** The running timer with its owner's title and the unanswered idle question, or null. */
  running(): Promise<ActiveTimer | null>
  /** Starts on a record; a timer running elsewhere is stopped first (one at a time). */
  start(args: TimerStart): Promise<ActiveTimer>
  /** Stops the running timer; null when none ran or it ran under a minute (not kept). */
  stop(): Promise<TimeRecord | null>
  /** Records of one owner, newest first; `from` / `to` bound the start. */
  list(query: TimeListQuery): Promise<TimeRecord[]>
  /** All the time of one owner (the running record counts to now). */
  summary(target: TimerTarget): Promise<TimeSummary>
  /** «Вручну»: a finished stretch of work. */
  create(input: TimeRecordInput): Promise<TimeRecord>
  update(args: { id: string; patch: TimeRecordPatch }): Promise<TimeRecord>
  remove(id: string): Promise<void>
  /** «Вас не було N хв»: discard — the away time is cut out of the running record; otherwise it stays. */
  idleAnswer(args: { discard: boolean }): Promise<ActiveTimer | null>
}
