import { useEffect, useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { clearAll, db, defaultSettings, deleteProfile, exportBackup, getProfileSettings, getSettings, restoreBackup, saveProfile, saveProfileSettings, saveSettings, subscribeData, validateBackup, type Backup, type Profile, type Settings } from '../../data/store'
import { Button, Input, Modal, setTheme } from '../../ui'
import { numberText } from '../../i18n'
import { dateParts, parseDateInput, resolveDateInputCalendar, todayISO, type Calendar } from '../../domain/calendar'
import { DatePicker } from '../../ui/DatePicker'
import styles from './SettingsPage.module.css'

const words = {
  fa: { back: 'بازگشت به هفته‌های زندگی', title: 'تنظیمات', appearance: 'ظاهر', light: 'روشن', dark: 'تیره', device: 'دستگاه', color: 'رنگ هفته‌های گذشته', language: 'زبان', calendar: 'تقویم', jalali: 'هجری خورشیدی', gregorian: 'میلادی', first: 'اول هفته', profiles: 'پروفایل‌ها', active: 'پروفایل فعال', edit: 'ویرایش', remove: 'حذف', name: 'نام', birth: 'تاریخ تولد', dateHint: 'سال/ماه/روز', badDate: 'تاریخ تولد معتبر نیست.', futureDate: 'تاریخ تولد نمی‌تواند بعد از امروز باشد.', avatar: 'تصویر پروفایل', lifespan: 'طول عمر برنامه‌ریزی‌شده', save: 'ذخیره', cancel: 'لغو', close: 'بستن', newProfile: 'ساخت پروفایل از ابتدا', warning: 'هفته‌های بیرون از بازه در جدول نمایش داده نمی‌شوند', years: 'سال‌های', backup: 'نسخهٔ پشتیبان', export: 'دریافت نسخهٔ پشتیبان', import: 'بازیابی نسخهٔ پشتیبان', file: 'انتخاب فایل پشتیبان JSON', preview: 'پیش‌نمایش نسخهٔ پشتیبان', version: 'نسخه', countProfiles: 'پروفایل', tasks: 'کار', routines: 'کار تکراری', replace: 'همهٔ داده‌های محلی و پروفایل فعال با داده‌های این فایل جایگزین می‌شوند.', confirmReplace: 'تأیید و جایگزینی داده‌ها', invalid: 'فایل پشتیبان نامعتبر است یا نسخه، تاریخ یا ارجاع پشتیبانی‌نشده دارد.', reset: 'پاک‌کردن همهٔ داده‌ها', resetTitle: 'پاک‌کردن همهٔ داده‌ها؟', resetScope: 'همهٔ پروفایل‌ها، تنظیمات، برنامه‌ها، رنگ‌ها، امتیازها و یادآورها از این دستگاه پاک می‌شوند.', typeName: 'برای تأیید، نام پروفایل فعال را وارد کنید', confirmReset: 'تأیید پاک‌کردن همهٔ داده‌ها', deleteTitle: 'حذف پروفایل؟', deleteScope: 'همهٔ داده‌های این پروفایل پاک می‌شوند.', confirmDelete: 'تأیید حذف پروفایل', error: 'عملیات انجام نشد. دوباره تلاش کنید.', saved: 'تغییرات ذخیره شد.', restored: 'نسخهٔ پشتیبان بازیابی شد.', invalidProfile: 'نام را وارد کنید و طول عمر را بین ۴۰ تا ۱۲۰ سال قرار دهید.', weekdays: ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'] },
  en: { back: 'Back to Life in Weeks', title: 'Settings', appearance: 'Appearance', light: 'Light', dark: 'Dark', device: 'Device', color: 'Past weeks color', language: 'Language', calendar: 'Calendar', jalali: 'Solar Hijri', gregorian: 'Gregorian', first: 'First weekday', profiles: 'Profiles', active: 'Active profile', edit: 'Edit', remove: 'Delete', name: 'Name', birth: 'Birth date', dateHint: 'Year/month/day', badDate: 'Enter a valid birth date.', futureDate: 'Birth date cannot be in the future.', avatar: 'Profile image', lifespan: 'Planned lifespan', save: 'Save', cancel: 'Cancel', close: 'Close', newProfile: 'Create a profile from scratch', warning: 'Weeks outside the range will not appear in the grid', years: 'Years', backup: 'Backup', export: 'Download backup', import: 'Restore backup', file: 'Choose JSON backup file', preview: 'Backup preview', version: 'Version', countProfiles: 'profiles', tasks: 'tasks', routines: 'routines', replace: 'All local data and the active profile will be replaced by this file.', confirmReplace: 'Confirm and replace data', invalid: 'The backup is invalid or contains an unsupported version, date, or reference.', reset: 'Clear all data', resetTitle: 'Clear all data?', resetScope: 'All profiles, preferences, agendas, colors, ratings and reminders will be removed from this device.', typeName: 'Enter the active profile name to confirm', confirmReset: 'Confirm clearing all data', deleteTitle: 'Delete profile?', deleteScope: 'All data for this profile will be deleted.', confirmDelete: 'Confirm profile deletion', error: 'The operation failed. Please try again.', saved: 'Changes saved.', restored: 'Backup restored.', invalidProfile: 'Enter a name and a lifespan between 40 and 120 years.', weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] },
} as const

export function SettingsPage() {
  const navigate = useNavigate()
  const [settings, setSettings] = useState<Settings>(defaultSettings)
  const [ready, setReady] = useState(false)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [edit, setEdit] = useState<Profile | null>(null)
  const [birthInput, setBirthInput] = useState('')
  const [birthCalendar, setBirthCalendar] = useState<Calendar>('jalali')
  const [birthError, setBirthError] = useState('')
  const [deleting, setDeleting] = useState<Profile | null>(null)
  const [reset, setReset] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [backup, setBackup] = useState<Backup | null>(null)
  const [status, setStatus] = useState('')
  const t = words[settings.language]
  const active = profiles.find(p => p.id === settings.activeProfileId)
  useEffect(() => subscribeData(async () => {
    const base = await getSettings()
    const scoped = base.activeProfileId ? await getProfileSettings(base.activeProfileId) : null
    const profiles = await db.profiles.toArray()
    return { settings: scoped ? { ...base, ...scoped, id: 'settings' as const } : base, profiles }
  }, value => { setSettings(value.settings); setProfiles(value.profiles); setReady(true) }), [])

  async function preferences(patch: Partial<Settings>) {
    try {
      if (settings.activeProfileId) await saveProfileSettings(settings.activeProfileId, patch)
      const next = await saveSettings(patch)
      if (patch.theme) setTheme(next.theme === 'device' ? 'system' : next.theme)
    } catch { setStatus(t.error) }
  }
  async function switchProfile(id: string) {
    try {
      const prefs = await getProfileSettings(id)
      const next = await saveSettings({ language: prefs.language, calendar: prefs.calendar, firstWeekday: prefs.firstWeekday, theme: prefs.theme, zones: prefs.zones, sound: prefs.sound, notifications: prefs.notifications, pastColor: prefs.pastColor, activeProfileId: id })
      setTheme(next.theme === 'device' ? 'system' : next.theme)
    } catch { setStatus(t.error) }
  }
  async function saveEdit() {
    if (!edit) return
    if (!edit.name.trim() || !Number.isInteger(edit.lifespan) || edit.lifespan < 40 || edit.lifespan > 120) { setStatus(t.invalidProfile); return }
    const birthDate = parseDateInput(birthInput, birthCalendar)
    if (!birthDate) { setBirthError(t.badDate); return }
    if (birthDate > todayISO()) { setBirthError(t.futureDate); return }
    setBirthError('')
    try { await saveProfile({ ...edit, birthDate }); setEdit(null); setStatus(t.saved) } catch { setStatus(t.error) }
  }
  async function download() {
    try {
      const data = await exportBackup()
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const a = document.createElement('a'); a.href = url; a.download = 'life-in-weeks-backup.json'; a.click(); URL.revokeObjectURL(url)
    } catch { setStatus(t.error) }
  }
  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file) return
    try { setBackup(validateBackup(JSON.parse(await file.text()))); setStatus('') } catch { setBackup(null); setStatus(t.invalid) }
  }
  async function restore() {
    if (!backup) return
    try { await restoreBackup(backup); const s = await getSettings(); setTheme(s.theme === 'device' ? 'system' : s.theme); setBackup(null); setStatus(words[s.language].restored); if (!s.activeProfileId) navigate('/onboarding') } catch { setStatus(t.error) }
  }
  async function removeProfile() {
    if (!deleting) return
    try { await deleteProfile(deleting.id); const s = await getSettings(); if (s.activeProfileId) await switchProfile(s.activeProfileId); setDeleting(null); if (!s.activeProfileId) navigate('/onboarding') } catch { setStatus(t.error) }
  }
  async function resetAll() {
    if (!active || confirmation !== active.name) return
    try { await clearAll(); setTheme('system'); setReset(false); navigate('/onboarding') } catch { setStatus(t.error) }
  }
  const n = (value: number) => numberText(value, settings.language)
  const original = profiles.find(p => p.id === edit?.id)
  if (!ready) return null
  return <div className={styles.page}>
    <Link to="/">{t.back}</Link><h1>{t.title}</h1>
    {status && <p role="status" className={styles.status}>{status}</p>}
    <section className={styles.card}><h2>{t.appearance}</h2><div className={styles.fields}>
      <label>{t.appearance}<select value={settings.theme} onChange={e => void preferences({ theme: e.target.value as Settings['theme'] })}><option value="light">{t.light}</option><option value="dark">{t.dark}</option><option value="device">{t.device}</option></select></label>
      <label>{t.color}<input type="color" value={settings.pastColor || '#176b3a'} onChange={e => void preferences({ pastColor: e.target.value })} /></label>
      <label>{t.language}<select value={settings.language} onChange={e => void preferences({ language: e.target.value as Settings['language'] })}><option value="fa">فارسی</option><option value="en">English</option></select></label>
      <label>{t.calendar}<select value={settings.calendar} onChange={e => void preferences({ calendar: e.target.value as Settings['calendar'] })}><option value="jalali">{t.jalali}</option><option value="gregorian">{t.gregorian}</option></select></label>
      <label>{t.first}<select value={settings.firstWeekday} onChange={e => void preferences({ firstWeekday: Number(e.target.value) })}>{t.weekdays.map((day, i) => <option value={i} key={day}>{day}</option>)}</select></label>
    </div></section>
    <section className={styles.card}><h2>{t.profiles}</h2><div className={styles.profiles}>{profiles.map(profile => <div className={styles.profile} key={profile.id}><label><input type="radio" name="active-profile" checked={profile.id === settings.activeProfileId} onChange={() => void switchProfile(profile.id)} /> {profile.name}{profile.id === settings.activeProfileId && ` (${t.active})`}</label><span className={styles.actions}><Button variant="secondary" onClick={() => { const calendar = resolveDateInputCalendar(profile.birthDate, settings.calendar); setBirthCalendar(calendar); const parts = dateParts(profile.birthDate, calendar); const format = new Intl.NumberFormat(settings.language === 'fa' ? 'fa-IR' : 'en-US', { useGrouping: false }); setBirthInput([parts.year, parts.month, parts.day].map(value => format.format(value)).join('/')); setBirthError(''); setStatus(''); setEdit(profile) }} aria-label={`${t.edit} ${profile.name}`}>{t.edit}</Button><Button variant="danger" onClick={() => setDeleting(profile)} aria-label={`${t.remove} ${profile.name}`}>{t.remove}</Button></span></div>)}</div><Button variant="secondary" onClick={() => navigate('/onboarding?new=1')}>{t.newProfile}</Button></section>
    <section className={styles.card}><h2>{t.backup}</h2><div className={styles.actions}><Button variant="secondary" onClick={() => void download()}>{t.export}</Button><label className={styles.file}>{t.import}<input type="file" accept="application/json,.json" aria-label={t.file} onChange={e => void chooseFile(e)} /></label></div></section>
    <section className={styles.card}><Button variant="danger" onClick={() => { setConfirmation(''); setReset(true) }}>{t.reset}</Button></section>
    <Modal open={!!edit} onClose={() => setEdit(null)} title={`${t.edit} ${edit?.name ?? ''}`} closeLabel={t.close}>{edit && <div className={styles.modalFields}>{status && <p role="alert">{status}</p>}<Input label={t.name} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /><DatePicker calendar={birthCalendar} language={settings.language} firstWeekday={settings.firstWeekday} maxDate={todayISO()} label={`${t.birth} (${birthCalendar === 'jalali' ? t.jalali : t.gregorian})`} hint={t.dateHint} error={birthError} value={birthInput} onValueChange={value => { setBirthInput(value); setBirthError('') }} /><Input label={t.avatar} value={edit.avatar ?? ''} onChange={e => setEdit({ ...edit, avatar: e.target.value })} /><Input label={t.lifespan} type="number" min="40" max="120" value={edit.lifespan} onChange={e => setEdit({ ...edit, lifespan: Number(e.target.value) })} />{original && edit.lifespan < original.lifespan && <p>{t.warning}: {t.years} {n(edit.lifespan + 1)}–{n(original.lifespan)}</p>}<div className={styles.actions}><Button onClick={() => void saveEdit()}>{t.save}</Button><Button variant="secondary" onClick={() => setEdit(null)}>{t.cancel}</Button></div></div>}</Modal>
    <Modal open={!!deleting} onClose={() => setDeleting(null)} title={t.deleteTitle} closeLabel={t.close}><p>{deleting?.name}: {t.deleteScope}</p><div className={styles.actions}><Button variant="danger" onClick={() => void removeProfile()}>{t.confirmDelete}</Button><Button variant="secondary" onClick={() => setDeleting(null)}>{t.cancel}</Button></div></Modal>
    <Modal open={reset} onClose={() => setReset(false)} title={t.resetTitle} closeLabel={t.close}><p>{t.resetScope}</p><Input label={`${t.typeName}: ${active?.name ?? ''}`} value={confirmation} onChange={e => setConfirmation(e.target.value)} /><div className={styles.actions}><Button variant="danger" disabled={!active || confirmation !== active.name} onClick={() => void resetAll()}>{t.confirmReset}</Button><Button variant="secondary" onClick={() => setReset(false)}>{t.cancel}</Button></div></Modal>
    <Modal open={!!backup} onClose={() => setBackup(null)} title={t.preview} closeLabel={t.close}>{backup && <>{status && <p role="alert">{status}</p>}<p>{t.version}: {n(backup.version)}</p><p>{n(backup.profiles.length)} {t.countProfiles}: {backup.profiles.map(p => p.name).join('، ')}</p><p>{n(backup.tasks.length)} {t.tasks}، {n(backup.routines.length)} {t.routines}</p><p>{t.replace}</p><div className={styles.actions}><Button variant="danger" onClick={() => void restore()}>{t.confirmReplace}</Button><Button variant="secondary" onClick={() => setBackup(null)}>{t.cancel}</Button></div></>}</Modal>
  </div>
}
