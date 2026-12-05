import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { db, getProfileSettings, getSettings, subscribeData, type Profile, type Settings } from '../data/store'
import { addDays, subscribeLocalDate, todayISO, validISO, weekAnchor } from '../domain/calendar'
import { LifeGridPage, OnboardingPage } from '../features/grid'
import { LifeMonthPage } from '../features/month'
import { AgendaDayPage, AgendaWeekPage } from '../features/agenda'
import { SettingsPage } from '../features/settings/SettingsPage'
import { ClockWidget } from '../features/clock'
import { setTheme } from '../ui'
import styles from './App.module.css'

type State = { profile: Profile | undefined; settings: Settings }

function Unavailable({ language }: { language: Settings['language'] }) {
  const fa = language === 'fa'
  return <section><h1>{fa ? 'این نما در دسترس نیست' : 'This view is unavailable'}</h1><Link to="/">{fa ? 'بازگشت به هفته‌های زندگی' : 'Back to Life in Weeks'}</Link></section>
}
function MonthRoute({ profile, language }: { profile: Profile; language: Settings['language'] }) {
  const { year: y, month: m } = useParams()
  const year = Number(y), month = Number(m)
  if (!y || !m || !/^[1-9]\d*$/.test(y) || !/^[1-9]\d*$/.test(m) || !Number.isSafeInteger(year) || year > profile.lifespan || month > 13) return <Unavailable language={language} />
  return <LifeMonthPage year={year} month={month} />
}
function DateRoute({ week, language }: { week: boolean; language: Settings['language'] }) {
  const { date } = useParams()
  if (!date || !validISO(date)) return <Unavailable language={language} />
  try { if (week && !validISO(addDays(date, 6))) return <Unavailable language={language} /> } catch { return <Unavailable language={language} /> }
  return week ? <AgendaWeekPage date={date} /> : <AgendaDayPage date={date} />
}
export function App() {
  const [state, setState] = useState<State | null>(null)
  const [today, setToday] = useState(todayISO)
  const [pendingProfileId, setPendingProfileId] = useState<string | null>(null)
  const navigate = useNavigate(), location = useLocation()
  useEffect(() => subscribeLocalDate(setToday), [])
  useEffect(() => subscribeData(async () => {
    const base = await getSettings()
    const profile = base.activeProfileId ? await db.profiles.get(base.activeProfileId) : undefined
    const preferences = profile ? await getProfileSettings(profile.id) : null
    return { profile, settings: preferences ? { ...base, ...preferences, id: 'settings' as const } : base }
  }, setState), [])
  useEffect(() => {
    if (!state) return
    document.documentElement.lang = state.settings.language
    document.documentElement.dir = state.settings.language === 'fa' ? 'rtl' : 'ltr'
    setTheme(state.settings.theme === 'device' ? 'system' : state.settings.theme)
  }, [state])
  useEffect(() => {
    if (pendingProfileId && state?.profile?.id === pendingProfileId) {
      setPendingProfileId(null)
      navigate('/', { replace: true })
    }
  }, [pendingProfileId, state, navigate])
  if (!state) return null
  const { profile, settings } = state
  const fa = settings.language === 'fa'
  const onboarding = location.pathname === '/onboarding'
  const creating = onboarding && new URLSearchParams(location.search).get('new') === '1'
  if (!profile && !onboarding) return <Navigate to="/onboarding" replace />
  if (profile && onboarding && !creating && !pendingProfileId) return <Navigate to="/" replace />
  return <div className={styles.shell} dir={fa ? 'rtl' : 'ltr'} lang={settings.language}>
    <header className={styles.header}>
      <Link to="/" className={styles.brand}>{fa ? 'زندگی در هفته‌ها' : 'Life in Weeks'}</Link>
      {profile && <nav aria-label={fa ? 'ناوبری اصلی' : 'Main navigation'} className={styles.nav}>
        <Link to="/">{fa ? 'هفته‌های زندگی' : 'Life in Weeks'}</Link>
        <Link to={`/week/${weekAnchor(today, settings.firstWeekday)}`}>{fa ? 'برنامهٔ هفته' : 'Week agenda'}</Link>
        <Link to="/settings">{fa ? 'تنظیمات' : 'Settings'}</Link>
      </nav>}
      <ClockWidget />
    </header>
    <main className={styles.main}>
      <Routes>
        <Route path="/onboarding" element={<OnboardingPage settings={settings} onComplete={saved => setPendingProfileId(saved.id)} onCancel={profile ? () => navigate('/settings') : undefined} />} />
        {profile && <>
          <Route path="/" element={<LifeGridPage profile={profile} settings={settings} onNavigate={navigate} />} />
          <Route path="/month/:year/:month" element={<MonthRoute profile={profile} language={settings.language} />} />
          <Route path="/week/:date" element={<DateRoute week language={settings.language} />} />
          <Route path="/day/:date" element={<DateRoute week={false} language={settings.language} />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Unavailable language={settings.language} />} />
        </>}
      </Routes>
    </main>
  </div>
}
