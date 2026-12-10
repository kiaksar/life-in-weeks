import { describe, expect, it } from 'vitest'
import { weekday } from '../../domain/calendar'
import { monthRows } from './LifeMonthPage'

describe('life month rows', () => {
  it('keeps four birth-anchored weeks and rotates each date into its weekday column', () => {
    for (let first = 0; first < 7; first++) {
      const rows = monthRows('2024-03-20', 1, 1, first)
      expect(rows.map(row => row.anchor)).toEqual(['2024-03-20', '2024-03-27', '2024-04-03', '2024-04-10'])
      const dates = rows.flatMap(row => row.dates)
      expect(new Set(dates).size).toBe(28)
      for (const row of rows) row.dates.forEach((date, index) => expect(weekday(date)).toBe((first + index) % 7))
      expect([...dates].sort()[0]).toBe('2024-03-20')
      expect([...dates].sort()[27]).toBe('2024-04-16')
    }
  })
})
