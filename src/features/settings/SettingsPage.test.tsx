import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearAll, getSettings, saveProfile, saveProfileSettings, saveSettings } from '../../data/store'
import { SettingsPage } from './SettingsPage'

beforeEach(async () => { await clearAll() })
afterEach(() => cleanup())
describe('settings', () => {
  it('switches profiles and restores their independent preferences', async () => {
    const a = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    const b = await saveProfile({ name: 'B', birthDate: '2000-01-01', lifespan: 90 })
    await saveSettings({ activeProfileId: a.id, language: 'en', calendar: 'jalali' })
    await saveProfileSettings(b.id, { language: 'fa', calendar: 'gregorian', firstWeekday: 1 })
    render(<MemoryRouter><SettingsPage /></MemoryRouter>)
    await screen.findByText('Profiles')
    fireEvent.click(screen.getByRole('radio', { name: 'B' }))
    await waitFor(async () => expect((await getSettings()).activeProfileId).toBe(b.id))
    expect(await screen.findByText('پروفایل‌ها')).toBeInTheDocument()
    const next = await getSettings()
    expect(next.calendar).toBe('gregorian')
    expect(next.firstWeekday).toBe(1)
  })
})
