import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearAll, db, saveProfile, saveProfileSettings, saveSettings, saveTask, saveRoutine, saveGroup, getDayEntries } from '../../data/store'
import { AgendaDayPage, AgendaWeekPage } from './index'
import { weekday } from '../../domain/calendar'

beforeEach(async () => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  await clearAll()
})
afterEach(cleanup)

async function setup() {
  const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 90 })
  await saveSettings({ activeProfileId: profile.id })
  await saveProfileSettings(profile.id, { language: 'en', calendar: 'gregorian' })
  const root = await saveTask({ profileId: profile.id, title: 'Root', date: '2024-03-20', time: null, groupId: null, parentId: null, completed: false, reminder: false })
  const child = await saveTask({ profileId: profile.id, title: 'Child', date: root.date, time: null, groupId: null, parentId: root.id, completed: false, reminder: false })
  render(<MemoryRouter><AgendaDayPage date={root.date} /></MemoryRouter>)
  await screen.findByRole('button', { name: 'Edit task Root' })
  return { profile, root, child }
}

describe('agenda regression checks', () => {
  it('rejects whitespace before moving a task, then moves current descendants without overwriting their edits', async () => {
    const { root, child } = await setup()
    fireEvent.click(screen.getByRole('button', { name: 'Edit task Root' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: '   ' } })
    fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: '2024/3/21' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Enter a title')
    expect((await db.tasks.get(root.id))?.date).toBe('2024-03-20')
    expect((await db.tasks.get(child.id))?.date).toBe('2024-03-20')
    await db.tasks.update(child.id, { title: 'Changed elsewhere', completed: true })
    fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'Updated root' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await db.tasks.get(root.id))?.date).toBe('2024-03-21'))
    expect(await db.tasks.get(child.id)).toMatchObject({ date: '2024-03-21', title: 'Changed elsewhere', completed: true })
  })

  it('keeps fractional and out-of-range repeat counts from rendering or submitting, and accepts both endpoints', async () => {
    await setup()
    fireEvent.click(screen.getByRole('button', { name: 'Repeat task Root' }))
    const dialog = screen.getByRole('dialog')
    const input = within(dialog).getByLabelText('Number of weeks')
    const submit = within(dialog).getByRole('button', { name: 'Create copies' })
    for (const value of ['1.5', '0', '53', '']) {
      fireEvent.change(input, { target: { value } })
      expect(submit).toBeDisabled()
      expect(within(dialog).getByRole('alert')).toHaveTextContent('whole number')
      expect(within(dialog).getByText('Copy dates: 0')).toBeInTheDocument()
    }
    for (const value of ['1', '52']) {
      fireEvent.change(input, { target: { value } })
      expect(submit).toBeEnabled()
      expect(within(dialog).getByText(`Copy dates: ${value}`)).toBeInTheDocument()
    }
  })
})


describe('date boundary navigation', () => {
  it.each([
    { kind: 'day', date: '0001-01-01', disabled: 'Previous', enabled: 'Next', target: '/day/0001-01-02' },
    { kind: 'day', date: '9999-12-31', disabled: 'Next', enabled: 'Previous', target: '/day/9999-12-30' },
    { kind: 'week', date: '0001-01-01', disabled: 'Previous', enabled: 'Next', target: '/week/0001-01-08' },
    { kind: 'week', date: '9999-12-25', disabled: 'Next', enabled: 'Previous', target: '/week/9999-12-18' },
    { kind: 'week', date: '9999-12-20', disabled: 'Next', enabled: 'Previous', target: '/week/9999-12-13' },
  ])('guards $kind navigation at $date', async ({ kind, date, disabled, enabled, target }) => {
    const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 90 })
    await saveSettings({ activeProfileId: profile.id })
    await saveProfileSettings(profile.id, { language: 'en', calendar: 'gregorian' })
    render(<MemoryRouter>{kind === 'day' ? <AgendaDayPage date={date} /> : <AgendaWeekPage date={date} />}</MemoryRouter>)
    expect(await screen.findByRole('button', { name: disabled })).toBeDisabled()
    expect(screen.getByRole('link', { name: enabled })).toHaveAttribute('href', target)
    expect(screen.queryByRole('link', { name: disabled })).not.toBeInTheDocument()
  })
})


it('shows independently scheduled routine descendants once, and completes only due occurrences', async () => {
  const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 90 })
  await saveSettings({ activeProfileId: profile.id })
  await saveProfileSettings(profile.id, { language: 'en', calendar: 'gregorian' })
  const root = await saveRoutine({ profileId: profile.id, title: 'Wednesday parent', startDate: '2024-03-20', weekdays: [3], time: null, reminder: false })
  const child = await saveRoutine({ profileId: profile.id, title: 'Thursday child', startDate: '2024-03-20', weekdays: [4], time: null, reminder: false, parentId: root.id })
  const grandchild = await saveRoutine({ profileId: profile.id, title: 'Wednesday grandchild', startDate: '2024-03-20', weekdays: [3], time: null, reminder: false, parentId: child.id })
  const view = render(<MemoryRouter><AgendaDayPage date="2024-03-20" /></MemoryRouter>)
  const parentCheck = await screen.findByRole('checkbox', { name: 'Done Wednesday parent' })
  expect(screen.getAllByRole('checkbox', { name: 'Done Wednesday grandchild' })).toHaveLength(1)
  expect(screen.queryByRole('checkbox', { name: 'Done Thursday child' })).not.toBeInTheDocument()
  fireEvent.click(parentCheck)
  await waitFor(async () => expect((await db.occurrences.get(`${grandchild.id}:2024-03-20`))?.completed).toBe(true))
  expect(await db.occurrences.get(`${child.id}:2024-03-20`)).toBeUndefined()
  view.rerender(<MemoryRouter><AgendaDayPage date="2024-03-21" /></MemoryRouter>)
  const childCheck = await screen.findByRole('checkbox', { name: 'Done Thursday child' })
  expect(screen.getAllByRole('checkbox', { name: 'Done Thursday child' })).toHaveLength(1)
  expect(screen.queryByRole('checkbox', { name: /Wednesday (parent|grandchild)/ })).not.toBeInTheDocument()
  fireEvent.click(childCheck)
  await waitFor(async () => expect((await db.occurrences.get(`${child.id}:2024-03-21`))?.completed).toBe(true))
  expect(await db.occurrences.get(`${root.id}:2024-03-21`)).toBeUndefined()
})


it('repeats a grouped nested Wednesday task on Thursday with independent incomplete copies', async () => {
  const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 90 })
  await saveSettings({ activeProfileId: profile.id })
  await saveProfileSettings(profile.id, { language: 'en', calendar: 'gregorian' })
  const group = await saveGroup({ profileId: profile.id, name: 'Personal' })
  const source = await saveTask({ profileId: profile.id, title: 'Read', date: '2026-04-15', time: '10:00', groupId: group.id, parentId: null, completed: true, reminder: true })
  const child = await saveTask({ profileId: profile.id, title: 'Chapter', date: source.date, time: null, groupId: group.id, parentId: source.id, completed: true, reminder: false })
  const grandchild = await saveTask({ profileId: profile.id, title: 'Notes', date: source.date, time: null, groupId: group.id, parentId: child.id, completed: true, reminder: false })
  const view = render(<MemoryRouter><AgendaDayPage date={source.date} /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Repeat task Read' }))
  const dialog = screen.getByRole('dialog')
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Wednesday' }))
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Thursday' }))
  expect(within(dialog).getByText('Copy dates: 1')).toBeInTheDocument()
  expect(within(dialog).getByText('April 16, 2026')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create copies' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  const copies = await db.tasks.where('[profileId+date]').equals([profile.id, '2026-04-16']).toArray()
  expect(copies).toHaveLength(3)
  const copy = copies.find(task => !task.parentId)!
  const copyChild = copies.find(task => task.parentId === copy.id)!
  const copyGrandchild = copies.find(task => task.parentId === copyChild.id)!
  expect(new Set([source.id, child.id, grandchild.id, copy.id, copyChild.id, copyGrandchild.id]).size).toBe(6)
  expect(copies.every(task => !task.completed && task.groupId === group.id)).toBe(true)
  expect(copy.reminder).toBe(true)
  expect((await db.tasks.where('[profileId+date]').equals([profile.id, source.date]).toArray())).toHaveLength(3)
  expect((await getDayEntries(profile.id, '2026-04-16'))).toHaveLength(1)
  view.rerender(<MemoryRouter><AgendaDayPage date="2026-04-16" /></MemoryRouter>)
  expect(await screen.findByRole('checkbox', { name: 'Done Read' })).toBeVisible()
})


it.each(['task', 'routine'] as const)('preserves an early Gregorian date when editing a %s in Jalali mode', async kind => {
  const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 90 })
  await saveSettings({ activeProfileId: profile.id })
  await saveProfileSettings(profile.id, { language: 'en', calendar: 'jalali' })
  const date = '0042-02-01'
  const item = kind === 'task'
    ? await saveTask({ profileId: profile.id, title: 'Early task', date, time: null, groupId: null, parentId: null, completed: false, reminder: false })
    : await saveRoutine({ profileId: profile.id, title: 'Early routine', startDate: date, weekdays: [weekday(date)], time: null, reminder: false })
  render(<MemoryRouter><AgendaDayPage date={date} /></MemoryRouter>)
  fireEvent.click((await screen.findAllByRole('button', { name: kind === 'task' ? 'Edit task Early task' : 'Edit routine Early routine' }))[0])
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByLabelText('Date (Gregorian)')).toHaveValue('42/2/1')
  fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'Updated' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  const saved = kind === 'task' ? await db.tasks.get(item.id) : await db.routines.get(item.id)
  expect(saved).toMatchObject(kind === 'task' ? { title: 'Updated', date } : { title: 'Updated', startDate: date })
})

it('keeps ordinary dates in the selected Jalali calendar', async () => {
  const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 90 })
  await saveSettings({ activeProfileId: profile.id })
  await saveProfileSettings(profile.id, { language: 'en', calendar: 'jalali' })
  await saveTask({ profileId: profile.id, title: 'Modern', date: '2024-03-20', time: null, groupId: null, parentId: null, completed: false, reminder: false })
  render(<MemoryRouter><AgendaDayPage date="2024-03-20" /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Edit task Modern' }))
  expect(within(screen.getByRole('dialog')).getByLabelText('Date')).toHaveValue('1403/1/1')
})
