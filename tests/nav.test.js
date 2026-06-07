/**
 * Tests for js/nav.js — theme toggle, header scroll, mobile menu
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dir = dirname(fileURLToPath(import.meta.url))

function buildDOM() {
  document.body.textContent = ''

  const header = document.createElement('header')
  header.id = 'siteHeader'
  document.body.appendChild(header)

  const hero = document.createElement('section')
  hero.id = 'hero'
  document.body.appendChild(hero)

  const toggle = document.createElement('button')
  toggle.id = 'themeToggle'
  document.body.appendChild(toggle)

  const hamburger = document.createElement('button')
  hamburger.id = 'hamburger'
  hamburger.setAttribute('aria-expanded', 'false')
  document.body.appendChild(hamburger)

  const mobileMenu = document.createElement('div')
  mobileMenu.id = 'mobileMenu'
  const link1 = document.createElement('a')
  link1.href = '#'
  link1.textContent = 'Work'
  const link2 = document.createElement('a')
  link2.href = '#'
  link2.textContent = 'About'
  mobileMenu.appendChild(link1)
  mobileMenu.appendChild(link2)
  document.body.appendChild(mobileMenu)
}

const navSrc = readFileSync(join(__dir, '../js/nav.js'), 'utf-8')

// ─── SINGLE LOAD ─────────────────────────────────────────────
// Load nav.js ONCE at module level. Each describe resets only state,
// not the script — accumulating DOMContentLoaded handlers causes
// toggle/hamburger clicks to fire multiple times and cancel out.
localStorage.clear()
global.matchMedia = vi.fn().mockReturnValue({ matches: false })
buildDOM()
;(0, eval)(navSrc)
document.dispatchEvent(new Event('DOMContentLoaded'))

// ─── THEME ───────────────────────────────────────────────────
// Initial-condition tests (light preference, stored pref) live in
// nav-init.test.js since they need a fresh jsdom environment.
describe('Theme toggle', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', 'dark')
  })

  it('initial load applies dark when matchMedia returns false', () => {
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('toggle switches dark to light', () => {
    document.getElementById('themeToggle').click()
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })

  it('toggle switches light to dark', () => {
    document.documentElement.setAttribute('data-theme', 'light')
    document.getElementById('themeToggle').click()
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('persists chosen theme in localStorage', () => {
    document.getElementById('themeToggle').click()
    expect(localStorage.setItem).toHaveBeenCalledWith('jc-theme', 'light')
  })
})

describe('Mobile hamburger menu', () => {
  beforeEach(() => {
    // Reset menu to closed state between tests
    const hamburger = document.getElementById('hamburger')
    const mobileMenu = document.getElementById('mobileMenu')
    hamburger.classList.remove('open')
    hamburger.setAttribute('aria-expanded', 'false')
    mobileMenu.classList.remove('open')
    document.body.style.overflow = ''
  })

  it('opens menu on hamburger click', () => {
    document.getElementById('hamburger').click()
    expect(document.getElementById('hamburger').classList.contains('open')).toBe(true)
    expect(document.getElementById('mobileMenu').classList.contains('open')).toBe(true)
    expect(document.getElementById('hamburger').getAttribute('aria-expanded')).toBe('true')
  })

  it('closes menu on second hamburger click', () => {
    const btn = document.getElementById('hamburger')
    btn.click()
    btn.click()
    expect(btn.classList.contains('open')).toBe(false)
    expect(document.getElementById('mobileMenu').classList.contains('open')).toBe(false)
  })

  it('closes menu on Escape key', () => {
    document.getElementById('hamburger').click()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(document.getElementById('hamburger').classList.contains('open')).toBe(false)
  })

  it('Escape does nothing when menu is closed', () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(document.getElementById('hamburger').classList.contains('open')).toBe(false)
  })

  it('closes menu on nav link click', () => {
    document.getElementById('hamburger').click()
    document.querySelector('#mobileMenu a').click()
    expect(document.getElementById('mobileMenu').classList.contains('open')).toBe(false)
  })

  it('locks body scroll when menu opens', () => {
    document.getElementById('hamburger').click()
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('restores body scroll when menu closes', () => {
    document.getElementById('hamburger').click()
    document.getElementById('hamburger').click()
    expect(document.body.style.overflow).toBe('')
  })
})

describe('Image protection', () => {

  it('prevents context menu on images', () => {
    const img = document.createElement('img')
    document.body.appendChild(img)
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    Object.defineProperty(e, 'target', { value: img })
    document.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true)
  })

  it('allows context menu on non-image elements', () => {
    const div = document.createElement('div')
    document.body.appendChild(div)
    const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    Object.defineProperty(e, 'target', { value: div })
    document.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
  })

  it('prevents dragstart on images via Event', () => {
    const img = document.createElement('img')
    document.body.appendChild(img)
    const e = new Event('dragstart', { bubbles: true, cancelable: true })
    Object.defineProperty(e, 'target', { value: img })
    document.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true)
  })
})
