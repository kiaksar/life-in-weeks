import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/app/App'
import * as store from '../src/data/store'
import type { Profile } from '../src/data/store'

vi.mock('../src/features/clock', () => ({ ClockWidget: () => null }))
vi.mock('../src/features/grid', () => ({
  OnboardingPage: ({ onComplete }: { onComplete: (profile: Profile) => void }) => {
    const [completed, setCompleted] = useState(false)
    return <button onClick={async () => {
    const profile = await store.saveProfile({ name: 'New', birthDate: '2000-01-01', lifespan: 40 })
    await store.saveSettings({ activeProfileId: profile.id })
    onComplete(profile)
    setCompleted(true)
  }}>{completed ? 'Saved' : 'Complete'}</button>
  },
  LifeGridPage: ({ profile }: { profile: Profile }) => <h1>Grid {profile.name}</h1>,
}))
function Location() { const location = useLocation(); return <output data-testid="location">{location.pathname}{location.search}</output> }
afterEach(async () => { cleanup(); vi.restoreAllMocks(); await store.clearAll() })
describe('onboarding transition', () => {
  it.each([false, true])('waits for the saved profile before navigating (existing profile: %s)', async existing => {
    if (existing) { const old = await store.saveProfile({ name: 'Old', birthDate: '1990-01-01', lifespan: 40 }); await store.saveSettings({ activeProfileId: old.id }) }
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const getPrefs = store.getProfileSettings
    vi.spyOn(store, 'getProfileSettings').mockImplementation(async id => {
      const profile = await store.db.profiles.get(id)
      if (profile?.name === 'New') await gate
      return getPrefs(id)
    })
    const path = existing ? '/onboarding?new=1' : '/onboarding'
    render(<MemoryRouter initialEntries={[path]}><App /><Location /></MemoryRouter>)
    fireEvent.click(await screen.findByRole('button', { name: 'Complete' }))
    await screen.findByRole('button', { name: 'Saved' })
    expect(screen.getByTestId('location')).toHaveTextContent(path)
    expect(screen.queryByText('Grid Old')).not.toBeInTheDocument()
    await act(async () => { release() })
    expect(await screen.findByRole('heading', { name: 'Grid New' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/)
  })
})
