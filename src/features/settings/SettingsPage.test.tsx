import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearAll, db, getSettings, saveProfile, saveProfileSettings, saveSettings, saveTask, setPaint } from '../../data/store'
import { SettingsPage } from './SettingsPage'
import { App } from '../../app/App'

beforeEach(async () => { await clearAll() })
afterEach(() => cleanup())
describe('settings', () => {
  it('updates document language and direction when the language changes', async () => {
    const profile = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    await saveSettings({ activeProfileId: profile.id })
    render(<MemoryRouter initialEntries={['/settings']}><App /></MemoryRouter>)
    const language = await screen.findByLabelText('زبان')
    fireEvent.change(language, { target: { value: 'en' } })
    await waitFor(() => expect(document.documentElement).toHaveAttribute('dir', 'ltr'))
    expect(document.documentElement).toHaveAttribute('lang', 'en')
    expect((await getSettings()).calendar).toBe('jalali')
  })
  it('validates a Jalali birth correction while preserving dated records and paint', async () => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    const profile = await saveProfile({ name: 'A', birthDate: '2000-01-01', lifespan: 90 })
    await saveSettings({ activeProfileId: profile.id, language: 'en', calendar: 'jalali' })
    await saveTask({ profileId: profile.id, title: 'Task', date: '2024-03-20', time: null, groupId: null, parentId: null, completed: false, reminder: false })
    await setPaint(profile.id, 12, '#123456')
    render(<MemoryRouter><SettingsPage /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit A' }))
    const input = screen.getByLabelText('Birth date (Solar Hijri)')
    fireEvent.change(input, { target: { value: '۱۴۰۲/۱۲/۳۰' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a valid birth date.')).toBeInTheDocument()
    fireEvent.change(input, { target: { value: '۱۵۰۰/۱/۱' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Birth date cannot be in the future.')).toBeInTheDocument()
    fireEvent.change(input, { target: { value: '۱۴۰۳/۱/۱' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await db.profiles.get(profile.id))?.birthDate).toBe('2024-03-20'))
    expect((await db.tasks.toArray())[0].date).toBe('2024-03-20')
    expect((await db.paint.toArray())[0].week).toBe(12)
  })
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
