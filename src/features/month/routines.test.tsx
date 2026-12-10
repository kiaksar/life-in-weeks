import { afterEach, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { clearAll, db, saveProfile, saveRoutine, saveSettings, saveProfileSettings } from '../../data/store'
import { LifeMonthPage } from './LifeMonthPage'

afterEach(async () => { cleanup(); await clearAll() })

it('summarizes and completes only routines due on the selected date', async () => {
  const profile = await saveProfile({ name: 'Test', birthDate: '2024-03-20', lifespan: 40 })
  await saveSettings({ activeProfileId: profile.id })
  await saveProfileSettings(profile.id, { language: 'en', calendar: 'gregorian' })
  const base = { profileId: profile.id, startDate: '2024-03-20', time: null, reminder: false }
  const root = await saveRoutine({ ...base, title: 'Root', weekdays: [3], parentId: null })
  const skipped = await saveRoutine({ ...base, title: 'Not due', weekdays: [4], parentId: root.id })
  const due = await saveRoutine({ ...base, title: 'Due child', weekdays: [3], parentId: skipped.id })
  render(<MemoryRouter><LifeMonthPage year={1} month={1} /></MemoryRouter>)
  const cell = await waitFor(() => {
    const found = document.querySelector('[data-date="2024-03-20"]')
    if (!found || !within(found as HTMLElement).queryByText('Root')) throw new Error('Waiting for entries')
    return found as HTMLElement
  })
  expect(within(cell).queryByText('Not due')).not.toBeInTheDocument()
  fireEvent.click(within(cell).getByText('Root'))
  expect(within(cell).getByText(/0\/1 subtasks/)).toBeInTheDocument()
  fireEvent.click(within(cell).getByRole('checkbox', { name: 'Complete Root' }))
  await waitFor(async () => expect((await db.occurrences.get(`${due.id}:2024-03-20`))?.completed).toBe(true))
  expect(await db.occurrences.get(`${skipped.id}:2024-03-20`)).toBeUndefined()
  expect(screen.getAllByText('Root').length).toBeGreaterThan(0)
})
