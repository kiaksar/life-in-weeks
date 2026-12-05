import { describe, expect, it } from 'vitest'
import { elapsed, formatDuration, type Timer } from './index'

describe('anchored clock calculations', () => {
  it('uses the anchor after a delayed tick and holds elapsed time while paused', () => {
    const running: Timer = { accumulated: 3000, anchor: 10000, duration: 0, run: '', laps: [] }
    expect(elapsed(running, 22500)).toBe(15500)
    expect(elapsed({ ...running, accumulated: 15500, anchor: null }, 90000)).toBe(15500)
    expect(elapsed({ ...running, accumulated: 15500, anchor: 90000 }, 92500)).toBe(18000)
  })
  it('formats countdowns and stopwatch hundredths without wrapping hours', () => {
    expect(formatDuration(0)).toBe('00:00:00')
    expect(formatDuration(90_061_239, true)).toBe('25:01:01.23')
    expect(formatDuration(-100)).toBe('00:00:00')
  })
})
