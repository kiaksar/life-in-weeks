import Dexie, { liveQuery, type Table } from 'dexie'
import { z } from 'zod'
import { addDays, validISO, weekday } from '../domain/calendar'

const date = z.string().refine(validISO, 'Invalid ISO date')
const id = z.string().min(1)
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable()
const profileSchema = z.object({ id, name: z.string().trim().min(1), birthDate: date, lifespan: z.number().int().min(40).max(120), avatar: z.string().optional() })
const timeZone = z.string().refine(value => {
  if (!value || /^[+-]/.test(value)) return false
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true } catch { return false }
}, 'Invalid time zone')
export const DEFAULT_PAST_COLOR = '#176b3a'
const settingsSchema = z.object({ id: z.literal('settings'), activeProfileId: id.nullable(), language: z.enum(['fa', 'en']), calendar: z.enum(['jalali', 'gregorian']), firstWeekday: z.number().int().min(0).max(6), theme: z.enum(['light', 'dark', 'device']), zones: z.array(timeZone), sound: z.boolean(), notifications: z.boolean(), pastColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid hex color').default(DEFAULT_PAST_COLOR) })
const groupSchema = z.object({ id, profileId: id, name: z.string().trim().min(1), order: z.number() })
const taskSchema = z.object({ id, profileId: id, title: z.string().trim().min(1), date, time, groupId: id.nullable(), parentId: id.nullable(), completed: z.boolean(), reminder: z.boolean(), order: z.number() })
const routineSchema = z.object({ id, profileId: id, title: z.string().trim().min(1), startDate: date, weekdays: z.array(z.number().int().min(0).max(6)).min(1), time, reminder: z.boolean(), order: z.number(), parentId: id.nullable().optional() })
const occurrenceSchema = z.object({ id, profileId: id, routineId: id, date, completed: z.boolean() })
const paintSchema = z.object({ id, profileId: id, week: z.number().int().nonnegative(), color: z.string().min(1) })
const ratingSchema = z.object({ id, profileId: id, band: z.number().int().nonnegative(), rating: z.number().int().min(1).max(5) })
const clockTimerSchema = z.object({ accumulated: z.number().finite().nonnegative(), anchor: z.number().finite().nonnegative().nullable(), duration: z.number().finite().nonnegative(), run: z.string(), laps: z.array(z.number().finite().nonnegative()) })
const profileSettingsSchema = settingsSchema.omit({ id: true, activeProfileId: true }).extend({ id, profileId: id, clockCountdown: clockTimerSchema.optional(), clockStopwatch: clockTimerSchema.optional() })
const reminderSchema = z.object({ id, profileId: id, kind: z.enum(['task', 'routine', 'countdown']), sourceId: id, date, scheduledTime: time, deliveredAt: z.number().nullable(), dismissed: z.boolean(), snoozeUntil: z.number().nullable(), snoozeCycle: z.number().int().nonnegative(), deliveredCycle: z.number().int().min(-1) })
export type ProfileSettings = z.infer<typeof profileSettingsSchema>
export type Profile = z.infer<typeof profileSchema>
export type Settings = z.infer<typeof settingsSchema>
export type Group = z.infer<typeof groupSchema>
export type Task = z.infer<typeof taskSchema>
export type Routine = z.infer<typeof routineSchema>
export type Occurrence = z.infer<typeof occurrenceSchema>
export type Paint = z.infer<typeof paintSchema>
export type Rating = z.infer<typeof ratingSchema>
export type ReminderRecord = z.infer<typeof reminderSchema>
export const defaultSettings: Settings = { id: 'settings', activeProfileId: null, language: 'fa', calendar: 'jalali', firstWeekday: 6, theme: 'device', zones: [], sound: false, notifications: false, pastColor: DEFAULT_PAST_COLOR }
export const newId = () => crypto.randomUUID()
export class PlannerDB extends Dexie {
  profileSettings!: Table<ProfileSettings, string>; profiles!: Table<Profile, string>; settings!: Table<Settings, string>; groups!: Table<Group, string>; tasks!: Table<Task, string>; routines!: Table<Routine, string>; occurrences!: Table<Occurrence, string>; paint!: Table<Paint, string>; ratings!: Table<Rating, string>; reminders!: Table<ReminderRecord, string>
  constructor(name = 'life-in-weeks') {
    super(name)
    this.version(1).stores({ profiles: 'id', settings: 'id', groups: 'id,profileId', tasks: 'id,profileId,[profileId+date],parentId,groupId', routines: 'id,profileId', occurrences: 'id,profileId,routineId,[profileId+date]', paint: 'id,profileId', ratings: 'id,profileId', reminders: 'id,profileId' }); this.version(2).stores({ profileSettings: 'id,profileId' })
  }
}
export const db = new PlannerDB()
export async function getSettings(): Promise<Settings> { return settingsSchema.parse((await db.settings.get('settings')) ?? defaultSettings) }
export async function saveSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<Settings> { const next = settingsSchema.parse({ ...await getSettings(), ...patch, id: 'settings' }); if (next.activeProfileId && !await db.profiles.get(next.activeProfileId)) throw new Error('Profile not found'); await db.settings.put(next); return next }
export async function getProfileSettings(profileId: string): Promise<ProfileSettings> { const existing = await db.profileSettings.get(profileId); if (existing) return profileSettingsSchema.parse(existing); return { id: profileId, profileId, language: defaultSettings.language, calendar: defaultSettings.calendar, firstWeekday: defaultSettings.firstWeekday, theme: defaultSettings.theme, zones: [...defaultSettings.zones], sound: defaultSettings.sound, notifications: defaultSettings.notifications, pastColor: defaultSettings.pastColor } }
export async function saveProfileSettings(profileId: string, patch: Partial<Omit<ProfileSettings, 'id' | 'profileId'>>): Promise<ProfileSettings> { await requireProfile(profileId); const value = profileSettingsSchema.parse({ ...await getProfileSettings(profileId), ...patch, id: profileId, profileId }); await db.profileSettings.put(value); return value }
export async function saveProfile(input: Omit<Profile, 'id'> & { id?: string }): Promise<Profile> { const value = profileSchema.parse({ ...input, id: input.id ?? newId() }); await db.profiles.put(value); return value }
export async function deleteProfile(profileId: string): Promise<void> {
  await db.transaction('rw', db.tables, async () => { for (const table of [db.groups, db.tasks, db.routines, db.occurrences, db.paint, db.ratings, db.reminders, db.profileSettings]) await table.where('profileId').equals(profileId).delete(); await db.profiles.delete(profileId); const s = await getSettings(); if (s.activeProfileId === profileId) { s.activeProfileId = (await db.profiles.toArray())[0]?.id ?? null; await db.settings.put(s) } })
}
export async function clearAll(): Promise<void> { await db.transaction('rw', db.tables, async () => { for (const table of db.tables) await table.clear() }) }
export function subscribeData<T>(query: () => Promise<T>, callback: (value: T) => void, onError?: (error: unknown) => void): () => void { const subscription = liveQuery(query).subscribe({ next: callback, error: onError }); return () => subscription.unsubscribe() }
async function requireProfile(profileId: string) { if (!await db.profiles.get(profileId)) throw new Error('Profile not found') }
export async function saveGroup(input: Omit<Group, 'id' | 'order'> & { id?: string; order?: number }): Promise<Group> { await requireProfile(input.profileId); const old = input.id ? await db.groups.get(input.id) : undefined; if (old && old.profileId !== input.profileId) throw new Error('Profile mismatch'); const value = groupSchema.parse({ ...input, id: input.id ?? newId(), order: old?.order ?? input.order ?? Date.now() }); await db.groups.put(value); return value }
export async function deleteGroup(profileId: string, groupId: string): Promise<void> { await db.transaction('rw', db.groups, db.tasks, async () => { const group = await db.groups.get(groupId); if (!group || group.profileId !== profileId) return; await db.tasks.where('profileId').equals(profileId).and(t => t.groupId === groupId).modify({ groupId: null }); await db.groups.delete(groupId) }) }
async function nextOrder(profileId: string): Promise<number> { const tasks = await db.tasks.where('profileId').equals(profileId).toArray(); const routines = await db.routines.where('profileId').equals(profileId).toArray(); return Math.max(Date.now(), ...tasks.map(x => x.order + 1), ...routines.map(x => x.order + 1)) }
export async function saveTask(input: Omit<Task, 'id' | 'order'> & { id?: string; order?: number }): Promise<Task> {
  await requireProfile(input.profileId); const old = input.id ? await db.tasks.get(input.id) : undefined
  if (old && old.profileId !== input.profileId) throw new Error('Profile mismatch')
  if (input.groupId && (await db.groups.get(input.groupId))?.profileId !== input.profileId) throw new Error('Group not found')
  if (input.parentId) { const parent = await db.tasks.get(input.parentId); if (!parent || parent.profileId !== input.profileId || parent.date !== input.date || parent.id === input.id) throw new Error('Invalid parent') }
  const value = taskSchema.parse({ ...input, reminder: Boolean(input.time && input.reminder), id: input.id ?? newId(), order: old?.order ?? input.order ?? await nextOrder(input.profileId) }); await db.tasks.put(value); return value
}
const taskEditSchema = taskSchema.pick({ title: true, date: true, time: true, groupId: true, reminder: true }).partial().strict()
export type TaskEdit = z.infer<typeof taskEditSchema>
export async function editTask(profileId: string, taskId: string, patch: TaskEdit): Promise<Task> {
  return db.transaction('rw', db.tasks, db.groups, async () => {
    const existing = await db.tasks.get(taskId)
    if (!existing || existing.profileId !== profileId) throw new Error('Task not found')
    const changes = taskEditSchema.parse(patch)
    const candidate = taskSchema.parse({ ...existing, ...changes, reminder: (changes.time === null ? false : changes.reminder ?? existing.reminder) })
    if (!candidate.time && candidate.reminder) throw new Error('Untimed reminder')
    if (candidate.groupId && (await db.groups.get(candidate.groupId))?.profileId !== profileId) throw new Error('Group not found')
    if (candidate.parentId && candidate.date !== existing.date) throw new Error('A subtask cannot move separately from its parent')
    if (candidate.date !== existing.date) {
      const all = await db.tasks.where('profileId').equals(profileId).toArray()
      const ids = new Set([taskId]); let size = 0
      while (size !== ids.size) { size = ids.size; all.forEach(task => { if (task.parentId && ids.has(task.parentId)) ids.add(task.id) }) }
      for (const task of all) if (task.id !== taskId && ids.has(task.id)) await db.tasks.update(task.id, { date: candidate.date })
    }
    await db.tasks.put(candidate)
    return candidate
  })
}

export async function deleteTask(profileId: string, taskId: string): Promise<void> { await db.transaction('rw', db.tasks, async () => { const all = await db.tasks.where('profileId').equals(profileId).toArray(); const ids = new Set([taskId]); let previous = 0; while (previous !== ids.size) { previous = ids.size; all.forEach(t => { if (t.parentId && ids.has(t.parentId)) ids.add(t.id) }) } await db.tasks.bulkDelete(all.filter(t => ids.has(t.id)).map(t => t.id)) }) }
export async function toggleTask(profileId: string, taskId: string, completed: boolean): Promise<void> { await db.transaction('rw', db.tasks, async () => { const all = await db.tasks.where('profileId').equals(profileId).toArray(); const root = all.find(t => t.id === taskId); if (!root) return; const ids = new Set([taskId]); let size = 0; while (size !== ids.size) { size = ids.size; all.forEach(t => { if (t.parentId && ids.has(t.parentId)) ids.add(t.id) }) } for (const task of all) if (ids.has(task.id)) { task.completed = completed; await db.tasks.put(task) } let parentId = root.parentId; while (parentId) { const parent = all.find(t => t.id === parentId); if (!parent) break; parent.completed = all.filter(t => t.parentId === parentId).every(t => t.completed); await db.tasks.put(parent); parentId = parent.parentId } }) }
export function taskState(task: Task, all: Task[]): 'checked' | 'unchecked' | 'mixed' { const children = all.filter(t => t.parentId === task.id); if (!children.length) return task.completed ? 'checked' : 'unchecked'; const states = children.map(t => taskState(t, all)); return states.every(s => s === 'checked') ? 'checked' : states.every(s => s === 'unchecked') ? 'unchecked' : 'mixed' }
export function repeatDates(sourceDate: string, weekdays: number[], weeks: number): string[] { if (!validISO(sourceDate) || !Number.isInteger(weeks) || weeks < 1 || weeks > 52 || !weekdays.length || weekdays.some(x => !Number.isInteger(x) || x < 0 || x > 6)) throw new Error('Invalid repeat schedule'); return Array.from({ length: weeks * 7 }, (_, i) => addDays(sourceDate, i + 1)).filter(d => validISO(d) && weekdays.includes(weekday(d))) }
export async function repeatTask(profileId: string, taskId: string, weekdays: number[], weeks: number): Promise<Task[]> { const all = await db.tasks.where('profileId').equals(profileId).toArray(); const source = all.find(t => t.id === taskId && !t.parentId); if (!source) throw new Error('Task not found'); const dates = repeatDates(source.date, weekdays, weeks); const result: Task[] = []; let order = await nextOrder(profileId); const clone = (task: Task, targetDate: string, parentId: string | null) => { const copy = { ...task, id: newId(), date: targetDate, parentId, completed: false, order: order++ }; result.push(copy); all.filter(t => t.parentId === task.id).forEach(t => clone(t, targetDate, copy.id)) }; dates.forEach(d => clone(source, d, null)); const validated = result.map(task => taskSchema.parse(task)); if (validated.length) await db.tasks.bulkAdd(validated); return validated }
export async function saveRoutine(input: Omit<Routine, 'id' | 'order'> & { id?: string; order?: number }): Promise<Routine> { await requireProfile(input.profileId); const old = input.id ? await db.routines.get(input.id) : undefined; if (old && old.profileId !== input.profileId) throw new Error('Profile mismatch'); if (input.parentId && (!(await db.routines.get(input.parentId)) || (await db.routines.get(input.parentId))?.profileId !== input.profileId || input.parentId === input.id)) throw new Error('Invalid parent'); const value = routineSchema.parse({ ...input, reminder: Boolean(input.time && input.reminder), id: input.id ?? newId(), order: old?.order ?? input.order ?? await nextOrder(input.profileId) }); await db.routines.put(value); return value }
export async function deleteRoutine(profileId: string, routineId: string): Promise<void> { await db.transaction('rw', db.routines, db.occurrences, async () => { const routines = await db.routines.where('profileId').equals(profileId).toArray(); if (!routines.some(r => r.id === routineId)) return; const ids = new Set([routineId]); let size = 0; while (size !== ids.size) { size = ids.size; routines.forEach(r => { if (r.parentId && ids.has(r.parentId)) ids.add(r.id) }) } for (const id of ids) await db.occurrences.where('routineId').equals(id).delete(); await db.routines.bulkDelete([...ids]) }) }

export function routineDue(routine: Routine, dateValue: string): boolean { return validISO(dateValue) && routine.startDate <= dateValue && routine.weekdays.includes(weekday(dateValue)) }
/** Immediate visible children on a date, traversing through unscheduled intermediate nodes. */
export function routineDueChildren(routine: Routine, routines: Routine[], dateValue: string): Routine[] {
  const children: Routine[] = []
  const walk = (parentId: string) => { for (const child of routines.filter(r => r.profileId === routine.profileId && r.parentId === parentId)) { if (routineDue(child, dateValue)) children.push(child); else walk(child.id) } }
  walk(routine.id)
  return children
}
export function routineState(routine: Routine, routines: Routine[], occurrences: Occurrence[], dateValue?: string): 'checked' | 'unchecked' | 'mixed' {
  const date = dateValue ?? occurrences[0]?.date
  const children = date ? routineDueChildren(routine, routines, date) : routines.filter(r => r.profileId === routine.profileId && r.parentId === routine.id)
  if (!children.length) return occurrences.some(o => o.profileId === routine.profileId && o.routineId === routine.id && (!date || o.date === date) && o.completed) ? 'checked' : 'unchecked'
  const states = children.map(r => routineState(r, routines, occurrences, date))
  return states.every(s => s === 'checked') ? 'checked' : states.every(s => s === 'unchecked') ? 'unchecked' : 'mixed'
}
export async function setRoutineCompletion(profileId: string, routineId: string, dateValue: string, completed: boolean): Promise<void> {
  if (!validISO(dateValue)) throw new Error('Invalid date')
  await db.transaction('rw', db.routines, db.occurrences, async () => {
    const routines = await db.routines.where('profileId').equals(profileId).toArray(); const root = routines.find(r => r.id === routineId); if (!root) throw new Error('Routine not found')
    if (!routineDue(root, dateValue)) throw new Error('Routine is not due on this date')
    const occurrences = await db.occurrences.where('[profileId+date]').equals([profileId, dateValue]).toArray()
    const set = async (nodeId: string, value: boolean) => { const item = occurrenceSchema.parse({ id: `${nodeId}:${dateValue}`, profileId, routineId: nodeId, date: dateValue, completed: value }); const index = occurrences.findIndex(o => o.id === item.id); if (index >= 0) occurrences[index] = item; else occurrences.push(item); await db.occurrences.put(item) }
    const apply = async (node: Routine) => { await set(node.id, completed); for (const child of routineDueChildren(node, routines, dateValue)) await apply(child) }
    await apply(root)
    let parentId = root.parentId; while (parentId) { const parent = routines.find(r => r.id === parentId); if (!parent) break; if (routineDue(parent, dateValue)) await set(parent.id, routineState(parent, routines, occurrences, dateValue) === 'checked'); parentId = parent.parentId }
  })
}

export type DayEntry = { kind: 'task'; task: Task; completed: boolean; time: string | null; order: number } | { kind: 'routine'; routine: Routine; date: string; completed: boolean; time: string | null; order: number }
export async function getDayEntries(profileId: string, dateValue: string): Promise<DayEntry[]> { if (!validISO(dateValue)) throw new Error('Invalid date'); const [tasks, routines, occurrences] = await Promise.all([db.tasks.where('[profileId+date]').equals([profileId, dateValue]).toArray(), db.routines.where('profileId').equals(profileId).toArray(), db.occurrences.where('[profileId+date]').equals([profileId, dateValue]).toArray()]); const entries: DayEntry[] = [...tasks.filter(t => !t.parentId).map(task => ({ kind: 'task' as const, task, completed: taskState(task, tasks) === 'checked', time: task.time, order: task.order })), ...routines.filter(r => { if (!routineDue(r, dateValue)) return false; let parentId = r.parentId; while (parentId) { const parent = routines.find(item => item.id === parentId); if (!parent) break; if (routineDue(parent, dateValue)) return false; parentId = parent.parentId } return true }).map(routine => ({ kind: 'routine' as const, routine, date: dateValue, completed: routineState(routine, routines, occurrences, dateValue) === 'checked', time: routine.time, order: routine.order }))]; return entries.sort((a, b) => a.time === b.time ? a.order - b.order : a.time === null ? 1 : b.time === null ? -1 : a.time.localeCompare(b.time)) }
export async function setPaint(profileId: string, week: number, color: string | null): Promise<void> { await requireProfile(profileId); const key = `${profileId}:${week}`; if (color === null) await db.paint.delete(key); else await db.paint.put(paintSchema.parse({ id: key, profileId, week, color })) }
export async function setRating(profileId: string, band: number, rating: number | null): Promise<void> { await requireProfile(profileId); const key = `${profileId}:${band}`; if (rating === null) await db.ratings.delete(key); else await db.ratings.put(ratingSchema.parse({ id: key, profileId, band, rating })) }
const backupSchema = z.object({ version: z.literal(1), profiles: z.array(profileSchema), settings: settingsSchema, profileSettings: z.array(profileSettingsSchema).default([]), groups: z.array(groupSchema), tasks: z.array(taskSchema), routines: z.array(routineSchema), occurrences: z.array(occurrenceSchema), paint: z.array(paintSchema), ratings: z.array(ratingSchema), reminders: z.array(reminderSchema) })
export type Backup = z.infer<typeof backupSchema>
export async function exportBackup(): Promise<Backup> { return db.transaction('r', db.tables, async () => ({ version: 1 as const, profiles: await db.profiles.toArray(), settings: await getSettings(), profileSettings: (await db.profileSettings.toArray()).map(value => profileSettingsSchema.parse(value)), groups: await db.groups.toArray(), tasks: await db.tasks.toArray(), routines: await db.routines.toArray(), occurrences: await db.occurrences.toArray(), paint: await db.paint.toArray(), ratings: await db.ratings.toArray(), reminders: await db.reminders.toArray() })) }
export function validateBackup(input: unknown): Backup {
  const data = backupSchema.parse(input)
  const unique = (values: { id: string }[]) => { if (new Set(values.map(x => x.id)).size !== values.length) throw new Error('Duplicate identifier') }
  for (const list of [data.profiles, data.groups, data.tasks, data.routines, data.occurrences, data.paint, data.ratings, data.reminders, data.profileSettings]) unique(list)
  const profiles = new Set(data.profiles.map(p => p.id)); if (data.settings.activeProfileId && !profiles.has(data.settings.activeProfileId)) throw new Error('Active profile not found')
  for (const list of [data.groups, data.tasks, data.routines, data.occurrences, data.paint, data.ratings, data.reminders, data.profileSettings]) for (const item of list) if (!profiles.has(item.profileId)) throw new Error('Profile reference not found')
  for (const prefs of data.profileSettings) if (prefs.id !== prefs.profileId) throw new Error('Invalid profile settings key')
  for (const mark of data.paint) if (mark.id !== `${mark.profileId}:${mark.week}`) throw new Error('Invalid paint key')
  for (const rating of data.ratings) if (rating.id !== `${rating.profileId}:${rating.band}`) throw new Error('Invalid rating key')
  for (const record of data.reminders) {
    const expected = record.kind === 'countdown' ? `${record.profileId}:countdown:${record.sourceId}` : `${record.profileId}:${record.kind}:${record.sourceId}:${record.date}`
    if (record.id !== expected) throw new Error('Invalid reminder key')
  }
  for (const task of data.tasks) {
    if (task.time === null && task.reminder) throw new Error('Untimed reminder')
    if (task.groupId && !data.groups.some(g => g.id === task.groupId && g.profileId === task.profileId)) throw new Error('Group reference not found')
    const seen = new Set([task.id]); let parentId = task.parentId
    while (parentId) { const parent = data.tasks.find(t => t.id === parentId && t.profileId === task.profileId && t.date === task.date); if (!parent || seen.has(parentId)) throw new Error('Invalid task tree'); seen.add(parentId); parentId = parent.parentId }
  }
  for (const routine of data.routines) { if (routine.time === null && routine.reminder) throw new Error('Untimed reminder'); const seen = new Set([routine.id]); let parentId = routine.parentId; while (parentId) { const parent = data.routines.find(r => r.id === parentId && r.profileId === routine.profileId); if (!parent || seen.has(parentId)) throw new Error('Invalid routine tree'); seen.add(parentId); parentId = parent.parentId } }
  for (const occurrence of data.occurrences) if (!data.routines.some(r => r.id === occurrence.routineId && r.profileId === occurrence.profileId) || occurrence.id !== `${occurrence.routineId}:${occurrence.date}`) throw new Error('Routine reference not found')
  for (const record of data.reminders) if (record.kind !== 'countdown' && !(record.kind === 'task' ? data.tasks : data.routines).some(item => item.id === record.sourceId && item.profileId === record.profileId)) throw new Error('Reminder reference not found')
  return data
}
export async function restoreBackup(input: unknown): Promise<void> { const data = validateBackup(input); await db.transaction('rw', db.tables, async () => { for (const table of db.tables) await table.clear(); await db.profiles.bulkPut(data.profiles); await db.settings.put(data.settings); await db.profileSettings.bulkPut(data.profileSettings); await db.groups.bulkPut(data.groups); await db.tasks.bulkPut(data.tasks); await db.routines.bulkPut(data.routines); await db.occurrences.bulkPut(data.occurrences); await db.paint.bulkPut(data.paint); await db.ratings.bulkPut(data.ratings); await db.reminders.bulkPut(data.reminders) }) }
export async function getDueEntries(profileId: string, dateValue: string, wallTime: string): Promise<DayEntry[]> { return (await getDayEntries(profileId, dateValue)).filter(entry => !entry.completed && entry.time !== null && entry.time <= wallTime && (entry.kind === 'task' ? entry.task.reminder : entry.routine.reminder)) }
export async function saveReminder(record: ReminderRecord): Promise<void> { await requireProfile(record.profileId); await db.reminders.put(reminderSchema.parse(record)) }
