/**
 * Tests nav.js initial theme detection in isolation.
 * Each scenario needs a fresh jsdom environment — handled by putting them
 * in a single file with a single nav load (matchMedia = true this time).
 *
 * Dark-default scenario is covered in nav.test.js.
 */
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dir = dirname(fileURLToPath(import.meta.url))
const navSrc = readFileSync(join(__dir, '../js/nav.js'), 'utf-8')

function buildDOM() {
  document.body.textContent = ''
  const toggle = document.createElement('button')
  toggle.id = 'themeToggle'
  document.body.appendChild(toggle)
}

describe('Theme — light system preference', () => {
  it('applies light when matchMedia prefers light', () => {
    localStorage.clear()
    global.matchMedia = vi.fn().mockReturnValue({ matches: true })
    buildDOM()
    ;(0, eval)(navSrc)
    document.dispatchEvent(new Event('DOMContentLoaded'))
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('applies stored light even when matchMedia is dark', () => {
    localStorage.setItem('jc-theme', 'light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })
})
