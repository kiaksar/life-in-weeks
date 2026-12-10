import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { clearAll, defaultSettings, saveProfile, setPaint } from '../../data/store'
import { LifeGridPage } from './index'

afterEach(async () => { cleanup(); await clearAll() })

it('keeps saved print colors while a paint draft exposes its state and can be cancelled', async () => {
  const profile = await saveProfile({ name: 'Test', birthDate: '2000-01-01', lifespan: 40 })
  await setPaint(profile.id, 0, '#112233')
  const { container } = render(<LifeGridPage profile={profile} settings={{ ...defaultSettings, language: 'en' }} onNavigate={vi.fn()} />)
  const first = container.querySelector<HTMLButtonElement>('[data-week="0"]')!
  await waitFor(() => expect(first).toHaveAttribute('aria-label', expect.stringContaining('painted #112233')))
  const action = (label: string) => [...container.querySelectorAll('button')].find(button => button.textContent === label)!
  fireEvent.click(action('Paint weeks'))
  expect(first).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(action('Eraser'))
  fireEvent.click(first)
  expect(first).toHaveAttribute('aria-pressed', 'false')
  expect(first).toHaveAttribute('aria-label', expect.stringContaining('unpainted'))
  expect(first.style.getPropertyValue('--print-color')).toBe('#112233')
  fireEvent.click(action('Cancel'))
  expect(first).toHaveAttribute('aria-label', expect.stringContaining('painted #112233'))
}, 30000)
