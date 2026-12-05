import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from '../src/app/App'
import { clearAll, saveProfile, saveSettings } from '../src/data/store'

afterEach(async () => { cleanup(); await clearAll() })
describe('application shell', () => {
  it('opens onboarding for an empty workspace', async () => {
    render(<MemoryRouter initialEntries={['/day/2024-03-20']}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'نام و تصویر پروفایل' })).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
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
