import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { clearAll, db, exportBackup, getDayEntries, restoreBackup, saveProfile, saveRoutine, saveSettings, saveTask, setRoutineCompletion, toggleTask, validateBackup } from './store'

beforeEach(async () => { await clearAll() })
describe('profile data', () => {
  it('isolates dates and routine completions by profile and day', async () => {
    const a = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const b = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    const r = await saveRoutine({ profileId: a.id, title: 'Routine', startDate: '2024-03-20', weekdays: [3, 4], time: null, reminder: false })
    await setRoutineCompletion(a.id, r.id, '2024-03-20', true)
    expect((await getDayEntries(a.id, '2024-03-20'))[0].completed).toBe(true)
    expect((await getDayEntries(a.id, '2024-03-21'))[0].completed).toBe(false)
    expect(await getDayEntries(b.id, '2024-03-20')).toEqual([])
  })
  it('updates ancestors and restores validated snapshots atomically', async () => {
    const p = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 }); await saveSettings({ activeProfileId: p.id })
    const root = await saveTask({ profileId: p.id, title: 'Root', date: '2024-03-20', time: null, groupId: null, parentId: null, completed: false, reminder: false })
    const child = await saveTask({ profileId: p.id, title: 'Child', date: root.date, time: null, groupId: null, parentId: root.id, completed: false, reminder: false })
    await toggleTask(p.id, child.id, true); expect((await getDayEntries(p.id, root.date))[0].completed).toBe(true)
    const backup = await exportBackup(); expect(() => validateBackup({ ...backup, version: 2 })).toThrow(); await expect(restoreBackup({ ...backup, profiles: [] })).rejects.toThrow(); expect(await db.profiles.count()).toBe(1)
    await clearAll(); await restoreBackup(backup); expect(await db.tasks.count()).toBe(2)
  })
})

describe('past-week color preferences', () => {
  it('defaults legacy records and validates isolated profile colors in backups', async () => {
    const { DEFAULT_PAST_COLOR, getSettings, getProfileSettings, saveProfileSettings } = await import('./store')
    const a = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const b = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    expect((await getSettings()).pastColor).toBe(DEFAULT_PAST_COLOR)
    await saveProfileSettings(a.id, { pastColor: '#123456' })
    expect((await getProfileSettings(b.id)).pastColor).toBe(DEFAULT_PAST_COLOR)
    await expect(saveProfileSettings(a.id, { pastColor: 'red' })).rejects.toThrow()
    const backup = await exportBackup()
    expect(backup.profileSettings[0].pastColor).toBe('#123456')
    const legacy = structuredClone(backup) as unknown as { settings: Record<string, unknown>; profileSettings: Record<string, unknown>[] }
    delete legacy.settings.pastColor
    delete legacy.profileSettings[0].pastColor
    const parsed = validateBackup(legacy)
    expect(parsed.settings.pastColor).toBe(DEFAULT_PAST_COLOR)
    expect(parsed.profileSettings[0].pastColor).toBe(DEFAULT_PAST_COLOR)
  })
})

describe('profile clock persistence', () => {
  it('stores and validates independent timers for each profile', async () => {
    const { getProfileSettings, saveProfileSettings } = await import('./store')
    const a = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const b = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    const timer = { accumulated: 1000, anchor: 12345, duration: 60000, run: 'one', laps: [1000] }
    await saveProfileSettings(a.id, { clockCountdown: timer, clockStopwatch: timer })
    expect((await getProfileSettings(a.id)).clockCountdown).toEqual(timer)
    expect((await getProfileSettings(b.id)).clockCountdown).toBeUndefined()
    await expect(saveProfileSettings(a.id, { clockStopwatch: { ...timer, accumulated: -1 } })).rejects.toThrow()
    expect(validateBackup(await exportBackup()).profileSettings[0].clockStopwatch).toEqual(timer)
  })
})
