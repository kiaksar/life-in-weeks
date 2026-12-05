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

describe('atomic task edits and preference isolation', () => {
  it('moves a validated tree together while preserving current completion and order', async () => {
    const { editTask } = await import('./store')
    const p = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const root = await saveTask({ profileId: p.id, title: 'Root', date: '2024-03-20', time: null, groupId: null, parentId: null, completed: false, reminder: false })
    const child = await saveTask({ profileId: p.id, title: 'Child', date: root.date, time: null, groupId: null, parentId: root.id, completed: false, reminder: false })
    const leaf = await saveTask({ profileId: p.id, title: 'Leaf', date: root.date, time: null, groupId: null, parentId: child.id, completed: false, reminder: false })
    await toggleTask(p.id, leaf.id, true)
    await expect(editTask(p.id, root.id, { title: ' ', date: '2024-03-21' })).rejects.toThrow()
    expect((await db.tasks.get(leaf.id))?.date).toBe(root.date)
    await editTask(p.id, root.id, { title: 'Updated', date: '2024-03-21' })
    expect(await db.tasks.get(root.id)).toMatchObject({ title: 'Updated', date: '2024-03-21', completed: true, order: root.order })
    expect(await db.tasks.get(leaf.id)).toMatchObject({ date: '2024-03-21', completed: true, order: leaf.order })
    await expect(editTask(p.id, child.id, { date: '2024-03-22' })).rejects.toThrow()
  })
  it('defaults a profile independently of the global settings mirror', async () => {
    const { getProfileSettings, defaultSettings } = await import('./store')
    const a = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const b = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    await saveSettings({ activeProfileId: a.id, language: 'en', calendar: 'gregorian', pastColor: '#123456' })
    expect(await getProfileSettings(b.id)).toMatchObject({ language: defaultSettings.language, calendar: defaultSettings.calendar, pastColor: defaultSettings.pastColor })
  })
})

describe('time zone validation', () => {
  it('accepts supported aliases and rejects invalid settings and backups before replacement', async () => {
    const { getSettings, saveProfileSettings } = await import('./store')
    const profile = await saveProfile({ name: 'Existing', birthDate: '2000-01-01', lifespan: 90 })
    await saveSettings({ activeProfileId: profile.id, zones: ['UTC', 'America/New_York'] })
    await saveProfileSettings(profile.id, { zones: ['UTC'] })
    await expect(saveSettings({ zones: ['Invalid/Zone'] })).rejects.toThrow()
    await expect(saveProfileSettings(profile.id, { zones: ['Invalid/Zone'] })).rejects.toThrow()
    const backup = await exportBackup()
    const badGlobal = { ...backup, settings: { ...backup.settings, zones: ['Invalid/Zone'] } }
    expect(() => validateBackup(badGlobal)).toThrow()
    await expect(restoreBackup(badGlobal)).rejects.toThrow()
    const badProfile = { ...backup, profileSettings: backup.profileSettings.map(settings => ({ ...settings, zones: ['Invalid/Zone'] })) }
    expect(() => validateBackup(badProfile)).toThrow()
    await expect(restoreBackup(badProfile)).rejects.toThrow()
    expect(await db.profiles.get(profile.id)).toMatchObject({ name: 'Existing' })
    expect(await getSettings()).toMatchObject({ activeProfileId: profile.id, zones: ['UTC', 'America/New_York'] })
  })
})

describe('backup key integrity', () => {
  it('rejects noncanonical keys without replacing existing data', async () => {
    const { saveProfileSettings, setPaint, setRating } = await import('./store')
    const p = await saveProfile({ name: 'Existing', birthDate: '2000-01-01', lifespan: 90 })
    await saveSettings({ activeProfileId: p.id }); await saveProfileSettings(p.id, { language: 'en' })
    await setPaint(p.id, 0, '#123456'); await setRating(p.id, 0, 3)
    const backup = await exportBackup()
    const reminder = { id: 'incorrect', profileId: p.id, kind: 'countdown' as const, sourceId: 'run', date: '2024-01-01', scheduledTime: null, deliveredAt: null, dismissed: false, snoozeUntil: null, snoozeCycle: 0, deliveredCycle: -1 }
    const malformed = [
      { ...backup, profileSettings: [{ ...backup.profileSettings[0], id: 'wrong' }] },
      { ...backup, paint: [{ ...backup.paint[0], id: 'wrong' }] },
      { ...backup, ratings: [{ ...backup.ratings[0], id: 'wrong' }] },
      { ...backup, reminders: [reminder] },
    ]
    for (const bad of malformed) { expect(() => validateBackup(bad)).toThrow(); await expect(restoreBackup(bad)).rejects.toThrow() }
    expect(await exportBackup()).toEqual(backup)
  })
})

describe('independently scheduled routine trees', () => {
  it('only traverses due nodes, exposes disjoint descendants and isolates profiles', async () => {
    const { routineDueChildren, routineState } = await import('./store')
    const p = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const other = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    const root = await saveRoutine({ profileId: p.id, title: 'Wednesday', startDate: '2024-03-20', weekdays: [3], time: null, reminder: false })
    const child = await saveRoutine({ profileId: p.id, title: 'Thursday', startDate: root.startDate, weekdays: [4], time: null, reminder: false, parentId: root.id })
    const leaf = await saveRoutine({ profileId: p.id, title: 'Both days', startDate: root.startDate, weekdays: [3, 4], time: null, reminder: false, parentId: child.id })
    const routines = [root, child, leaf]
    expect(routineDueChildren(root, routines, '2024-03-20').map(r => r.id)).toEqual([leaf.id])
    expect((await getDayEntries(p.id, '2024-03-20')).map(e => e.kind === 'routine' && e.routine.id)).toEqual([root.id])
    await setRoutineCompletion(p.id, root.id, '2024-03-20', true)
    expect(await db.occurrences.get(`${child.id}:2024-03-20`)).toBeUndefined()
    expect((await db.occurrences.get(`${leaf.id}:2024-03-20`))?.completed).toBe(true)
    expect((await getDayEntries(p.id, '2024-03-21')).map(e => e.kind === 'routine' && e.routine.id)).toEqual([child.id])
    expect(routineState(child, routines, [], '2024-03-21')).toBe('unchecked')
    await expect(setRoutineCompletion(p.id, child.id, '2024-03-20', true)).rejects.toThrow()
    await expect(setRoutineCompletion(other.id, child.id, '2024-03-21', true)).rejects.toThrow()
    await setRoutineCompletion(p.id, child.id, '2024-03-21', true)
    expect(await db.occurrences.get(`${root.id}:2024-03-21`)).toBeUndefined()
    expect((await getDayEntries(p.id, '2024-03-21'))[0].completed).toBe(true)
    expect(await getDayEntries(other.id, '2024-03-21')).toEqual([])
  })
})

describe('repeat at the calendar horizon', () => {
  it('only previews and persists canonical dates and exports a valid backup', async () => {
    const { repeatDates, repeatTask } = await import('./store')
    const weekdays = [0, 1, 2, 3, 4, 5, 6]
    const p = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const source = await saveTask({ profileId: p.id, title: 'Boundary', date: '9999-12-30', time: null, groupId: null, parentId: null, completed: false, reminder: false })
    expect(repeatDates(source.date, weekdays, 52)).toEqual(['9999-12-31'])
    expect((await repeatTask(p.id, source.id, weekdays, 52)).map(t => t.date)).toEqual(['9999-12-31'])
    const end = await saveTask({ profileId: p.id, title: 'End', date: '9999-12-31', time: null, groupId: null, parentId: null, completed: false, reminder: false })
    expect(repeatDates(end.date, weekdays, 1)).toEqual([])
    expect(await repeatTask(p.id, end.id, weekdays, 1)).toEqual([])
    const backup = await exportBackup()
    expect(validateBackup(backup)).toEqual(backup)
    await restoreBackup(backup)
    expect(await db.tasks.count()).toBe(3)
  })
})
