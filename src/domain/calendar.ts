import { Temporal } from '@js-temporal/polyfill'
import { isValidJalaaliDate, toGregorian, toJalaali } from 'jalaali-js'

export type Calendar = 'jalali' | 'gregorian'
export type Language = 'fa' | 'en'
export type ISODate = string
export const normalizeDigits = (value: string) => value.replace(/[۰-۹٠-٩]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c) >= 0 ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c) : '٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
export function validISO(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false
  try { return Temporal.PlainDate.from(value, { overflow: 'reject' }).toString() === value } catch { return false }
}
export function parseDateInput(value: string, calendar: Calendar): ISODate | null {
  const match = normalizeDigits(value.trim()).match(/^(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,2})$/)
  if (!match) return null
  const [, y, m, d] = match.map(Number)
  try {
    if (calendar === 'jalali') {
      if (!isValidJalaaliDate(y, m, d)) return null
      const g = toGregorian(y, m, d)
      const result = Temporal.PlainDate.from({ year: g.gy, month: g.gm, day: g.gd }, { overflow: 'reject' }).toString()
      return validISO(result) ? result : null
    }
    if (y < 1 || y > 9999) return null
    return Temporal.PlainDate.from({ year: y, month: m, day: d }, { overflow: 'reject' }).toString()
  } catch { return null }
}
export function addDays(date: ISODate, days: number): ISODate { return Temporal.PlainDate.from(date).add({ days }).toString() }
export function daysBetween(from: ISODate, to: ISODate): number { return Temporal.PlainDate.from(from).until(Temporal.PlainDate.from(to), { largestUnit: 'day' }).days }
export function weekday(date: ISODate): number { return Temporal.PlainDate.from(date).dayOfWeek % 7 }
export function weekAnchor(date: ISODate, firstWeekday: number): ISODate { return addDays(date, -((weekday(date) - firstWeekday + 7) % 7)) }
export function lifePosition(birth: ISODate, date: ISODate) {
  const day = daysBetween(birth, date), week = Math.floor(day / 7)
  return { day, week, year: Math.floor(week / 52) + 1, month: Math.floor(((week % 52) + 52) % 52 / 4) + 1, weekOfYear: ((week % 52) + 52) % 52 + 1 }
}
export function lifeMonthDates(birth: ISODate, year: number, month: number): ISODate[] {
  if (!Number.isInteger(year) || year < 1 || !Number.isInteger(month) || month < 1 || month > 13) throw new RangeError('Invalid life month')
  return Array.from({ length: 28 }, (_, i) => addDays(birth, (year - 1) * 364 + (month - 1) * 28 + i))
}
export function completedAge(birth: ISODate, today: ISODate): number {
  const b = Temporal.PlainDate.from(birth), t = Temporal.PlainDate.from(today)
  let age = t.year - b.year
  const anniversary = b.month === 2 && b.day === 29 && !t.inLeapYear ? Temporal.PlainDate.from({ year: t.year, month: 3, day: 1 }) : Temporal.PlainDate.from({ year: t.year, month: b.month, day: b.day })
  if (Temporal.PlainDate.compare(t, anniversary) < 0) age--
  return Math.max(0, age)
}
export function lifeStats(birth: ISODate, today: ISODate, lifespan: number) {
  const day = daysBetween(birth, today), totalWeeks = lifespan * 52
  const elapsedWeeks = Math.max(0, Math.min(totalWeeks, Math.floor(day / 7)))
  return { age: completedAge(birth, today), totalWeeks, elapsedWeeks, remainingWeeks: totalWeeks - elapsedWeeks, currentWeek: day >= 0 && day < lifespan * 364 ? Math.floor(day / 7) : null }
}
/** Calendar used to populate and parse a date input, including unsupported Jalali dates. */
export function resolveDateInputCalendar(date: ISODate, preferred: Calendar): Calendar {
  const d = Temporal.PlainDate.from(date)
  if (preferred === 'jalali') { try { const j = toJalaali(d.year, d.month, d.day); if (parseDateInput(`${j.jy}/${j.jm}/${j.jd}`, 'jalali') !== date) return 'gregorian' } catch { return 'gregorian' } }
  return preferred
}
export function formatDate(date: ISODate, calendar: Calendar = 'jalali', language: Language = 'fa', options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' }): string {
  const d = Temporal.PlainDate.from(date)
  const displayCalendar = resolveDateInputCalendar(date, calendar)
  const instant = new Date(0)
  instant.setUTCFullYear(d.year, d.month - 1, d.day)
  instant.setUTCHours(12, 0, 0, 0)
  return new Intl.DateTimeFormat(`${language === 'fa' ? 'fa-IR' : 'en-US'}-u-ca-${displayCalendar === 'jalali' ? 'persian' : 'gregory'}`, { ...options, timeZone: 'UTC' }).format(instant)
}
export function dateParts(date: ISODate, calendar: Calendar) {
  const d = Temporal.PlainDate.from(date)
  if (resolveDateInputCalendar(date, calendar) === 'jalali') { const j = toJalaali(d.year, d.month, d.day); return { year: j.jy, month: j.jm, day: j.jd } }
  return { year: d.year, month: d.month, day: d.day }
}

export function todayISO(now: Date = new Date()): ISODate { return `${now.getFullYear().toString().padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` }
export function subscribeLocalDate(callback: (date: ISODate) => void, now: () => Date = () => new Date()): () => void {
  let timer: ReturnType<typeof setTimeout>
  const refresh = () => { clearTimeout(timer); const current = now(); callback(todayISO(current)); const next = new Date(current); next.setHours(24, 0, 0, 0); timer = setTimeout(refresh, Math.max(1, next.getTime() - current.getTime() + 10)) }
  const visibility = () => { if (document.visibilityState === 'visible') refresh() }
  refresh(); window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', visibility)
  return () => { clearTimeout(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', visibility) }
}
