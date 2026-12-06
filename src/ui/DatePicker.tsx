import { useId, useState, type ComponentProps } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { dateParts, normalizeDigits, parseDateInput, resolveDateInputCalendar, todayISO, weekday, type Calendar, type Language } from '../domain/calendar'
import { Button, Input, Modal } from './index'
import styles from './datePicker.module.css'

const monthNames = {
  jalali: {
    fa: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
    en: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'],
  },
  gregorian: {
    fa: ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
}
const weekdayNames = {
  fa: ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
}

type PickerMonth = { year: number; month: number }
type DatePickerProps = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type' | 'max'> & {
  calendar: Calendar
  language: Language
  firstWeekday: number
  value: string
  onValueChange: (value: string) => void
  maxDate?: string
}

function shiftMonth({ year, month }: PickerMonth, delta: number): PickerMonth {
  const offset = year * 12 + month - 1 + delta
  return { year: Math.floor(offset / 12), month: ((offset % 12 + 12) % 12) + 1 }
}

export function DatePicker({ calendar, language, firstWeekday, value, onValueChange, maxDate, disabled, ...input }: DatePickerProps) {
  const [view, setView] = useState<PickerMonth | null>(null)
  const [yearText, setYearText] = useState('')
  const monthHeadingId = useId()
  const fa = language === 'fa'
  const n = new Intl.NumberFormat(fa ? 'fa-IR' : 'en-US', { useGrouping: false }).format
  const months = monthNames[calendar][language]
  const today = todayISO()
  const selected = parseDateInput(value, calendar)
  const isoDay = ({ year, month }: PickerMonth, day: number) => parseDateInput(`${year}/${month}/${day}`, calendar)
  const canShow = (month: PickerMonth) => {
    const first = isoDay(month, 1)
    return first !== null && (!maxDate || first <= maxDate)
  }
  const showMonth = (next: PickerMonth) => {
    setView(next)
    setYearText(n(next.year))
  }
  const open = () => {
    const reference = selected ?? today
    const capped = maxDate && reference > maxDate ? maxDate : reference
    const anchor = resolveDateInputCalendar(capped, calendar) === calendar ? capped : today
    showMonth(dateParts(anchor, calendar))
  }
  const previous = view && shiftMonth(view, -1)
  const next = view && shiftMonth(view, 1)
  const first = view && isoDay(view, 1)
  const offset = first ? (weekday(first) - firstWeekday + 7) % 7 : 0
  const days = view ? Array.from({ length: 31 }, (_, index) => isoDay(view, index + 1)).filter(date => date !== null) : []
  const title = calendar === 'jalali' ? (fa ? 'تقویم هجری خورشیدی' : 'Solar Hijri calendar') : (fa ? 'تقویم میلادی' : 'Gregorian calendar')

  return <>
    <div className={styles.field}>
      <Input {...input} value={value} onChange={event => onValueChange(event.target.value)} disabled={disabled} />
      <Button variant="secondary" className={styles.trigger} disabled={disabled} aria-haspopup="dialog"
        aria-label={fa ? 'انتخاب تاریخ از تقویم' : 'Choose date from calendar'} onClick={open}>
        <CalendarDays size={18} aria-hidden="true" />
      </Button>
    </div>
    {view && <Modal open onClose={() => setView(null)} title={title} closeLabel={fa ? 'بستن تقویم' : 'Close calendar'}>
      <div className={styles.calendar}>
        <div className={styles.navigation}>
          <Button variant="ghost" disabled={!previous || !canShow(previous)} aria-label={fa ? 'ماه قبل' : 'Previous month'}
            onClick={() => { if (previous) showMonth(previous) }}>
            {fa ? <ChevronRight size={18} aria-hidden="true" /> : <ChevronLeft size={18} aria-hidden="true" />}
          </Button>
          <div className={styles.period}>
            <select aria-label={fa ? 'ماه' : 'Month'} value={view.month} onChange={event => showMonth({ ...view, month: Number(event.target.value) })}>
              {months.map((month, index) => <option key={month} value={index + 1} disabled={!canShow({ year: view.year, month: index + 1 })}>{month}</option>)}
            </select>
            <input aria-label={fa ? 'سال' : 'Year'} inputMode="numeric" value={yearText} onBlur={() => setYearText(n(view.year))}
              onChange={event => {
                const text = event.target.value
                setYearText(text)
                const digits = normalizeDigits(text)
                if (!/^\d{1,4}$/.test(digits)) return
                const year = Number(digits)
                const nextMonth = { ...view, year }
                if (canShow(nextMonth)) setView(nextMonth)
                else {
                  // Moving into the maximum year can require an earlier month.
                  const last = maxDate && dateParts(maxDate, calendar)
                  if (last && last.year === year && canShow(last)) setView({ year, month: last.month })
                }
              }} />
          </div>
          <Button variant="ghost" disabled={!next || !canShow(next)} aria-label={fa ? 'ماه بعد' : 'Next month'}
            onClick={() => { if (next) showMonth(next) }}>
            {fa ? <ChevronLeft size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
          </Button>
        </div>
        <p id={monthHeadingId} className={styles.srOnly} aria-live="polite">{months[view.month - 1]} {n(view.year)}</p>
        <div className={styles.days} role="group" aria-labelledby={monthHeadingId}>
          {Array.from({ length: 7 }, (_, index) => {
            const name = weekdayNames[language][(firstWeekday + index) % 7]
            return <span className={styles.weekday} key={name} title={name} aria-hidden="true">{fa ? name.slice(0, 1) : name}</span>
          })}
          {Array.from({ length: offset }, (_, index) => <span key={index} aria-hidden="true" />)}
          {days.map((date, index) => <button key={date} type="button" className={styles.day} disabled={Boolean(maxDate && date > maxDate)}
            aria-label={`${weekdayNames[language][weekday(date)]}، ${n(index + 1)} ${months[view.month - 1]} ${n(view.year)}`}
            aria-pressed={date === selected} aria-current={date === today ? 'date' : undefined}
            onClick={() => {
              onValueChange([view.year, view.month, index + 1].map(n).join('/'))
              setView(null)
            }}>{n(index + 1)}</button>)}
        </div>
      </div>
    </Modal>}
  </>
}
