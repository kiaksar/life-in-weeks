import { describe, expect, it } from 'vitest'
import { elapsed, formatDuration, type Timer } from './index'

describe('anchored clock calculations', () => {
  it('uses the anchor after a delayed tick and holds elapsed time while paused', () => {
    const running: Timer = { accumulated: 3000, anchor: 10000, duration: 0, run: '', laps: [] }
    expect(elapsed(running, 22500)).toBe(15500)
    expect(elapsed({ ...running, accumulated: 15500, anchor: null }, 90000)).toBe(15500)
    expect(elapsed({ ...running, accumulated: 15500, anchor: 90000 }, 92500)).toBe(18000)
  })
  it('formats countdowns and stopwatch hundredths without wrapping hours', () => {
    expect(formatDuration(0)).toBe('00:00:00')
    expect(formatDuration(90_061_239, true)).toBe('25:01:01.23')
    expect(formatDuration(-100)).toBe('00:00:00')
  })
})

import 'fake-indexeddb/auto'
import { beforeEach } from 'vitest'
import { clearAll, db, saveProfile, saveTask, toggleTask } from '../../data/store'
import { reconcileReminders } from './index'

beforeEach(async () => { await clearAll() })
describe('reminder reconciliation', () => {
  it('delivers a current countdown snooze once and preserves profile isolation', async () => {
    const a = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const b = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    const now = new Date(2026, 0, 2, 0, 1).getTime()
    const record = { id: `${a.id}:countdown:run`, profileId: a.id, kind: 'countdown' as const, sourceId: 'run', date: '2026-01-01', scheduledTime: null, deliveredAt: now - 400000, dismissed: false, snoozeUntil: now - 1, snoozeCycle: 1, deliveredCycle: 0 }
    const other = { ...record, id: `${b.id}:countdown:run`, profileId: b.id }
    await db.reminders.bulkPut([record, other])
    expect(await reconcileReminders(a.id, now, true, 'run', 'Finished')).toEqual(['Finished'])
    expect(await reconcileReminders(a.id, now + 1000, true, 'run', 'Finished')).toEqual([])
    expect((await db.reminders.get(record.id))?.deliveredCycle).toBe(1)
    expect(await db.reminders.get(other.id)).toEqual(other)
  })
  it('retains a delivered task alert across midnight until completed', async () => {
    const profile = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const task = await saveTask({ profileId: profile.id, title: 'Evening', date: '2026-01-01', time: '23:59', groupId: null, parentId: null, completed: false, reminder: true })
    const before = new Date(2026, 0, 1, 23, 59, 30).getTime()
    const after = new Date(2026, 0, 2, 0, 1).getTime()
    expect(await reconcileReminders(profile.id, before, false, '', 'Finished')).toEqual(['Evening'])
    expect(await reconcileReminders(profile.id, after, false, '', 'Finished')).toEqual([])
    const record = (await db.reminders.where('profileId').equals(profile.id).toArray())[0]
    expect(record).toMatchObject({ sourceId: task.id, dismissed: false, deliveredCycle: 0 })
    await toggleTask(profile.id, task.id, true)
    await reconcileReminders(profile.id, after, false, '', 'Finished')
    expect(await db.reminders.get(record.id)).toMatchObject({ dismissed: true, snoozeUntil: null })
  })
  it('retains delivery history while a bell is disabled and re-enabled', async () => {
    const a = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const b = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    const task = await saveTask({ profileId: a.id, title: 'Bell', date: '2026-01-02', time: '10:00', groupId: null, parentId: null, completed: false, reminder: true })
    const now = new Date(2026, 0, 2, 10, 1).getTime()
    expect(await reconcileReminders(a.id, now, false, '', 'Finished')).toEqual(['Bell'])
    const record = (await db.reminders.where('profileId').equals(a.id).toArray())[0]
    await saveTask({ ...task, reminder: false })
    expect(await reconcileReminders(a.id, now + 1000, false, '', 'Finished')).toEqual([])
    expect(await db.reminders.get(record.id)).toEqual(record)
    expect(await reconcileReminders(b.id, now + 2000, false, '', 'Finished')).toEqual([])
    await saveTask({ ...task, reminder: true })
    expect(await reconcileReminders(a.id, now + 3000, false, '', 'Finished')).toEqual([])
    expect(await db.reminders.get(record.id)).toEqual(record)
    await db.reminders.put({ ...record, snoozeCycle: 1, snoozeUntil: now + 4000 })
    expect(await reconcileReminders(a.id, now + 5000, false, '', 'Finished')).toEqual(['Bell'])
    expect(await reconcileReminders(a.id, now + 6000, false, '', 'Finished')).toEqual([])
  })

})
