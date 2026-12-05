import { describe, expect, it } from 'vitest'
import { addDays, completedAge, dateParts, daysBetween, formatDate, lifeMonthDates, lifePosition, lifeStats, parseDateInput, resolveDateInputCalendar, validISO } from './calendar'

describe('civil calendar', () => {
  it('maps birth-anchored boundaries and horizon', () => {
    const birth = '2024-03-20'
    for (const [offset, year, month, week] of [[0, 1, 1, 1], [6, 1, 1, 1], [7, 1, 1, 2], [27, 1, 1, 4], [28, 1, 2, 5], [363, 1, 13, 52], [364, 2, 1, 1]]) {
      const p = lifePosition(birth, addDays(birth, offset)); expect([p.year, p.month, p.weekOfYear]).toEqual([year, month, week])
    }
    expect(lifeMonthDates(birth, 1, 1)).toHaveLength(28)
    expect(lifeStats(birth, addDays(birth, 40 * 364), 40)).toMatchObject({ elapsedWeeks: 2080, remainingWeeks: 0, currentWeek: null })
  })
  it('validates and converts calendar dates', () => {
    expect(parseDateInput('۱۴۰۳/۰۱/۰۱', 'jalali')).toBe('2024-03-20')
    expect(dateParts('2024-03-20', 'jalali')).toEqual({ year: 1403, month: 1, day: 1 })
    expect(parseDateInput('2023-02-29', 'gregorian')).toBeNull()
    expect(parseDateInput('2024-02-29', 'gregorian')).toBe('2024-02-29')
    expect(parseDateInput('1402/12/30', 'jalali')).toBeNull()
    expect(validISO('2024-02-30')).toBe(false)
  })
  it('counts civil dates through DST and leap anniversaries', () => {
    expect(daysBetween('2024-03-09', addDays('2024-03-09', 2))).toBe(2)
    expect(completedAge('2000-02-29', '2023-02-28')).toBe(22)
    expect(completedAge('2000-02-29', '2023-03-01')).toBe(23)
  })
})

it('handles early and out-of-range calendar dates safely', () => {
  expect(formatDate('0042-02-01', 'gregorian', 'en')).toContain('42')
  expect(formatDate('0042-02-01', 'gregorian', 'en')).not.toContain('1942')
  expect(dateParts('9999-12-31', 'jalali')).toEqual({ year: 9999, month: 12, day: 31 })
  expect(formatDate('9999-12-31', 'jalali', 'en')).toContain('9999')
  expect(validISO('0000-01-01')).toBe(false)
  expect(parseDateInput('0000-01-01', 'gregorian')).toBeNull()
  expect(parseDateInput('9999/01/01', 'jalali')).toBeNull()
})

it('round trips editable dates using the displayed fallback calendar', () => {
  for (const iso of ['0042-02-01', '0580-09-10', '2024-03-20', '9999-12-31']) {
    const calendar = resolveDateInputCalendar(iso, 'jalali')
    const { year, month, day } = dateParts(iso, calendar)
    expect(parseDateInput(`${year}/${month}/${day}`, calendar)).toBe(iso)
  }
  expect(resolveDateInputCalendar('0042-02-01', 'jalali')).toBe('gregorian')
  expect(resolveDateInputCalendar('0580-09-10', 'jalali')).toBe('gregorian')
  const earliest = parseDateInput('0/1/1', 'jalali')
  expect(earliest).not.toBeNull()
  expect(resolveDateInputCalendar(earliest!, 'jalali')).toBe('jalali')
  const parts = dateParts(earliest!, 'jalali')
  expect(parseDateInput(`${parts.year}/${parts.month}/${parts.day}`, 'jalali')).toBe(earliest)
  expect(resolveDateInputCalendar('2024-03-20', 'jalali')).toBe('jalali')
  expect(resolveDateInputCalendar('2024-03-20', 'gregorian')).toBe('gregorian')
})
