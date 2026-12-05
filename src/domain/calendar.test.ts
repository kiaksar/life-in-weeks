import { describe, expect, it } from 'vitest'
import { addDays, completedAge, dateParts, daysBetween, lifeMonthDates, lifePosition, lifeStats, parseDateInput, validISO } from './calendar'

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
