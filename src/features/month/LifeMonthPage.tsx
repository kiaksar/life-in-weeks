import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { db, defaultSettings, deleteRoutine, deleteTask, getDayEntries, getProfileSettings, getSettings, saveRoutine, saveTask, setRoutineCompletion, subscribeData, toggleTask, type DayEntry, type Group, type Profile, type ProfileSettings, type Task, type Routine, type Occurrence, taskState, routineState } from '../../data/store'
import { formatDate, lifeMonthDates, subscribeLocalDate, todayISO, weekday } from '../../domain/calendar'
import { numberText } from '../../i18n'
import { Button, Input, Modal } from '../../ui'
import styles from './month.module.css'

type Data = { profile?: Profile; settings: ProfileSettings | typeof defaultSettings; entries: Record<string, DayEntry[]>; groups: Group[]; tasks: Task[]; routines: Routine[]; occurrences: Occurrence[] }
type Editor = { date: string; kind: 'task' | 'routine' }
export function monthRows(birth: string, year: number, month: number, firstWeekday: number) {
  const dates = lifeMonthDates(birth, year, month)
  return Array.from({ length: 4 }, (_, row) => {
    const week = dates.slice(row * 7, row * 7 + 7)
    return { anchor: week[0], dates: [...week].sort((a, b) => ((weekday(a) - firstWeekday + 7) % 7) - ((weekday(b) - firstWeekday + 7) % 7)) }
  })
}
export function LifeMonthPage({ year, month }: { year: number; month: number }) {
  const [data, setData] = useState<Data>({ settings: defaultSettings, entries: {}, groups: [], tasks: [], routines: [], occurrences: [] })
  const [today, setToday] = useState(todayISO)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<{ entry: DayEntry; date: string } | null>(null)
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [group, setGroup] = useState('')
  const [error, setError] = useState('')
  useEffect(() => subscribeLocalDate(setToday), [])
  useEffect(() => subscribeData(async () => {
    const settings = await getSettings()
    const profile = settings.activeProfileId ? await db.profiles.get(settings.activeProfileId) : undefined
    const prefs = profile ? await getProfileSettings(profile.id) : settings
    if (!profile || !Number.isInteger(year) || !Number.isInteger(month) || year < 1 || year > profile.lifespan || month < 1 || month > 13) return { profile, settings: prefs, entries: {}, groups: [], tasks: [], routines: [], occurrences: [] }
    const dates = lifeMonthDates(profile.birthDate, year, month)
    const [lists, groups, tasks, routines, occurrences] = await Promise.all([Promise.all(dates.map(date => getDayEntries(profile.id, date))), db.groups.where('profileId').equals(profile.id).toArray(), db.tasks.where('profileId').equals(profile.id).toArray(), db.routines.where('profileId').equals(profile.id).toArray(), db.occurrences.where('profileId').equals(profile.id).toArray()])
    return { profile, settings: prefs, entries: Object.fromEntries(dates.map((date, index) => [date, lists[index]])), groups, tasks, routines, occurrences }
  }, setData), [year, month])
  const { profile, settings } = data
  const fa = settings.language === 'fa'
  const tr = (persian: string, english: string) => fa ? persian : english
  const n = (value: number) => numberText(value, settings.language)
  const dateLabel = (date: string) => formatDate(date, settings.calendar, settings.language, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  if (!profile || !Number.isInteger(year) || !Number.isInteger(month) || year < 1 || year > profile.lifespan || month < 1 || month > 13) return <section><h1>{tr('این نما در دسترس نیست', 'This view is unavailable')}</h1><Link to="/">{tr('بازگشت به هفته‌های زندگی', 'Back to Life in Weeks')}</Link></section>
  const rows = monthRows(profile.birthDate, year, month, settings.firstWeekday)
  const weekdays = Array.from({ length: 7 }, (_, index) => (settings.firstWeekday + index) % 7)
  const weekdayNames = fa ? ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const openEditor = (date: string, kind: Editor['kind']) => { setTitle(''); setTime(''); setGroup(''); setError(''); setEditor({ date, kind }) }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!editor || !title.trim()) { setError(tr('عنوان را وارد کنید', 'Enter a title')); return }
    try {
      if (editor.kind === 'task') await saveTask({ profileId: profile.id, title: title.trim(), date: editor.date, time: time || null, groupId: group || null, parentId: null, completed: false, reminder: false })
      else await saveRoutine({ profileId: profile.id, title: title.trim(), startDate: editor.date, weekdays: [weekday(editor.date)], time: time || null, reminder: false, parentId: null })
      setEditor(null)
    } catch { setError(tr('ذخیره انجام نشد', 'Could not save')) }
  }
  const previous = month === 1 ? [year - 1, 13] : [year, month - 1]
  const next = month === 13 ? [year + 1, 1] : [year, month + 1]
  return <section className={styles.page}>
    <header className={styles.header}><div><Link to="/">{tr('بازگشت به هفته‌های زندگی', 'Back to Life in Weeks')}</Link><h1>{tr(`ماه ${n(month)} از سال ${n(year)} زندگی`, `Life month ${n(month)}, year ${n(year)}`)}</h1></div><div className={styles.toolbar}>
      {year > 1 || month > 1 ? <Link to={`/month/${previous[0]}/${previous[1]}`}>{tr('ماه قبل', 'Previous month')}</Link> : <span aria-disabled="true">{tr('ماه قبل', 'Previous month')}</span>}
      {year < profile.lifespan || month < 13 ? <Link to={`/month/${next[0]}/${next[1]}`}>{tr('ماه بعد', 'Next month')}</Link> : <span aria-disabled="true">{tr('ماه بعد', 'Next month')}</span>}
      <Button variant="secondary" onClick={() => window.print()}>{tr('چاپ برنامهٔ ماه', 'Print month')}</Button></div></header>
    <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th scope="col">{tr('هفته', 'Week')}</th>{weekdays.map(day => <th scope="col" key={day}>{weekdayNames[day]}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={row.anchor}><th scope="row"><Link to={`/week/${row.anchor}`}>{tr(`برنامهٔ هفتهٔ ${n((month - 1) * 4 + rowIndex + 1)}`, `Week ${n((month - 1) * 4 + rowIndex + 1)} agenda`)}</Link></th>{row.dates.map(date => {
      const entries = data.entries[date] ?? []
      return <td key={date} data-date={date} className={`${styles.cell} ${date < today ? styles.past : ''} ${date === today ? styles.today : ''}`}>
        <Link className={styles.date} to={`/day/${date}`} aria-current={date === today ? 'date' : undefined} aria-label={dateLabel(date)}>{formatDate(date, settings.calendar, settings.language, { month: 'short', day: 'numeric' })}{date === today && <span> · {tr('امروز', 'Today')}</span>}</Link>
        <ul className={styles.entries}>{entries.slice(0, 5).map(entry => {
          const item = entry.kind === 'task' ? entry.task : entry.routine
          const state = entry.kind === 'task' ? taskState(entry.task, data.tasks) : routineState(entry.routine, data.routines, data.occurrences.filter(o => o.date === date))
          const children = entry.kind === 'task' ? data.tasks.filter(t => t.parentId === item.id) : data.routines.filter(r => r.parentId === item.id)
          const done = entry.kind === 'task' ? children.filter(child => taskState(child as Task, data.tasks) === 'checked').length : children.filter(child => routineState(child as Routine, data.routines, data.occurrences.filter(o => o.date === date)) === 'checked').length
          const groupName = entry.kind === 'task' ? data.groups.find(g => g.id === entry.task.groupId)?.name : undefined
          return <li key={`${entry.kind}:${item.id}`} className={styles.entry}><input type="checkbox" checked={state === 'checked'} ref={el => { if (el) el.indeterminate = state === 'mixed' }} aria-label={tr(`${entry.completed ? 'بازگرداندن به انجام‌نشده' : 'انجام شد'} ${item.title}`, `${entry.completed ? 'Mark incomplete' : 'Complete'} ${item.title}`)} onChange={() => { void (entry.kind === 'task' ? toggleTask(profile.id, item.id, state !== 'checked') : setRoutineCompletion(profile.id, item.id, date, state !== 'checked')) }} /><details><summary><span className={entry.completed ? styles.completed : ''}>{entry.time && <time>{entry.time} </time>}{item.title}</span></summary><div className={styles.detail}>{entry.kind === 'routine' ? tr('کار تکراری', 'Routine') : groupName || tr('کار', 'Task')}{children.length > 0 && ` · ${n(done)}/${n(children.length)} ${tr('زیرکار', 'subtasks')}`}<button type="button" onClick={() => setDeleting({ entry, date })} aria-label={tr(`${entry.kind === 'routine' ? 'حذف کار تکراری' : 'حذف کار'} ${item.title}`, `Delete ${entry.kind === 'routine' ? 'routine' : 'task'} ${item.title}`)}>{tr('حذف', 'Delete')}</button></div></details></li>
        })}</ul>
        {entries.length > 5 && <Link className={styles.overflow} to={`/day/${date}`}>{tr(`نمایش ${n(entries.length - 5)} مورد دیگر`, `Show ${n(entries.length - 5)} more`)}</Link>}
        <div className={styles.add}><button type="button" onClick={() => openEditor(date, 'task')} aria-label={tr(`افزودن کار برای ${dateLabel(date)}`, `Add task for ${dateLabel(date)}`)}>+ {tr('کار', 'Task')}</button><button type="button" onClick={() => openEditor(date, 'routine')} aria-label={tr(`افزودن کار تکراری از ${dateLabel(date)}`, `Add routine from ${dateLabel(date)}`)}>+ {tr('تکراری', 'Routine')}</button></div>
      </td>})}</tr>)}</tbody></table></div>
    <Modal open={!!editor} onClose={() => setEditor(null)} title={editor?.kind === 'routine' ? tr('افزودن کار تکراری', 'Add routine') : tr('افزودن کار', 'Add task')} closeLabel={tr('بستن', 'Close')}><form className={styles.form} onSubmit={event => { void save(event) }}><p>{editor && dateLabel(editor.date)}</p><Input label={tr('عنوان', 'Title')} value={title} onChange={event => setTitle(event.target.value)} error={error} autoFocus /><Input label={tr('زمان (اختیاری)', 'Time (optional)')} type="time" value={time} onChange={event => setTime(event.target.value)} />{editor?.kind === 'routine' && <p>{tr('تکرار هر', 'Repeats every')} {weekdayNames[weekday(editor.date)]}</p>}{editor?.kind === 'task' && data.groups.length > 0 && <label>{tr('گروه', 'Group')} <select value={group} onChange={event => setGroup(event.target.value)}><option value="">{tr('بدون گروه', 'No group')}</option>{data.groups.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}<div><Button type="submit">{tr('ذخیره', 'Save')}</Button> <Button variant="secondary" onClick={() => setEditor(null)}>{tr('لغو', 'Cancel')}</Button></div></form></Modal>
    <Modal open={!!deleting} onClose={() => setDeleting(null)} title={deleting?.entry.kind === 'routine' ? tr('حذف کار تکراری', 'Delete routine') : tr('حذف کار', 'Delete task')} closeLabel={tr('بستن', 'Close')}><p>{deleting?.entry.kind === 'routine' ? tr('این کار تکراری و همهٔ سابقهٔ انجام آن حذف می‌شود.', 'This removes the routine and its completion history.') : tr('این کار و زیرکارهای آن حذف می‌شوند.', 'This removes the task and its subtasks.')}</p><Button variant="danger" onClick={() => { if (!deleting) return; const entry = deleting.entry; void (entry.kind === 'task' ? deleteTask(profile.id, entry.task.id) : deleteRoutine(profile.id, entry.routine.id)).then(() => setDeleting(null)) }}>{tr('حذف', 'Delete')}</Button> <Button variant="secondary" onClick={() => setDeleting(null)}>{tr('لغو', 'Cancel')}</Button></Modal>
  </section>
}
