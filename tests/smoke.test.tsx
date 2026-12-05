import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '../src/app/App'

describe('application', () => {
  it('renders the Persian title', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'زندگی در هفته‌ها' })).toBeInTheDocument()
  })
})
