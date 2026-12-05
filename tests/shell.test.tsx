import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/app/App'
import { clearAll, saveProfile, saveSettings } from '../src/data/store'

vi.mock('../src/features/agenda', () => ({
  AgendaWeekPage: ({ date }: { date: string }) => <h1>week {date}</h1>,
  AgendaDayPage: ({ date }: { date: string }) => <h1>day {date}</h1>,
}))

afterEach(async () => { cleanup(); await clearAll() })
describe('application shell', () => {
  it('opens onboarding for an empty workspace', async () => {
    render(<MemoryRouter initialEntries={['/day/2024-03-20']}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'نام و تصویر پروفایل' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
  it('checks the complete week interval and canonical day boundaries', async () => {
    const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 40 })
    await saveSettings({ activeProfileId: profile.id })
    for (const [path, heading] of [
      ['/week/9999-12-25', 'week 9999-12-25'],
      ['/week/9999-12-26', 'این نما در دسترس نیست'],
      ['/week/9999-12-29', 'این نما در دسترس نیست'],
      ['/day/9999-12-31', 'day 9999-12-31'],
      ['/day/+010000-01-01', 'این نما در دسترس نیست'],
      ['/day/0001-01-01', 'day 0001-01-01'],
      ['/day/0000-12-31', 'این نما در دسترس نیست'],
    ]) {
      const view = render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
      expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
      view.unmount()
    }
  })
  it('rejects invalid dates and life months for an active profile', async () => {
    const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 40 })
    await saveSettings({ activeProfileId: profile.id })
    const view = render(<MemoryRouter initialEntries={['/month/41/1']}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'این نما در دسترس نیست' })).toBeInTheDocument()
    view.unmount()
    render(<MemoryRouter initialEntries={['/day/2024-02-30']}><App /></MemoryRouter>)
    await waitFor(() => expect(screen.getByRole('heading', { name: 'این نما در دسترس نیست' })).toBeInTheDocument())
  })
})
