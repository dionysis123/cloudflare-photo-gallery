/**
 * Tests for js/lightbox.js — full-screen image viewer
 *
 * Load the script ONCE to avoid accumulating stale closures from multiple evals.
 * beforeEach resets visual state only (close the lightbox).
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dir = dirname(fileURLToPath(import.meta.url))

// Build lightbox DOM elements once
function buildLightboxDOM() {
  document.body.textContent = ''

  const box = document.createElement('div')
  box.id = 'lightbox'

  const img = document.createElement('img')
  img.id = 'lbImage'
  box.appendChild(img)

  const alt = document.createElement('div')
  alt.id = 'lbAlt'
  box.appendChild(alt)

  const count = document.createElement('div')
  count.id = 'lbCount'
  box.appendChild(count)

  const close = document.createElement('button')
  close.id = 'lbClose'
  box.appendChild(close)

  const prev = document.createElement('button')
  prev.id = 'lbPrev'
  box.appendChild(prev)

  const next = document.createElement('button')
  next.id = 'lbNext'
  box.appendChild(next)

  document.body.appendChild(box)
}

// Load script once — promotes `const Lightbox` to globalThis
beforeAll(() => {
  buildLightboxDOM()
  const raw = readFileSync(join(__dir, '../js/lightbox.js'), 'utf-8')
  const wrapped = raw.replace('const Lightbox', 'globalThis.Lightbox')
  ;(0, eval)(wrapped)
  document.dispatchEvent(new Event('DOMContentLoaded'))
})

beforeEach(() => {
  // Reset state between tests: close lightbox, restore scroll
  globalThis.Lightbox.close()
  document.body.style.overflow = ''
  document.getElementById('lbCount').textContent = ''
  document.getElementById('lbAlt').textContent = ''
})

const IMAGES = [
  { src: 'http://x.com/1.webp', alt: 'Mountain' },
  { src: 'http://x.com/2.webp', alt: 'Ocean' },
  { src: 'http://x.com/3.webp', alt: 'Desert' },
]

describe('Lightbox.open', () => {
  it('adds "open" class to lightbox element', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    expect(document.getElementById('lightbox').classList.contains('open')).toBe(true)
  })

  it('shows correct image src and alt', () => {
    globalThis.Lightbox.open(IMAGES, 1)
    expect(document.getElementById('lbImage').src).toBe(IMAGES[1].src)
    expect(document.getElementById('lbAlt').textContent).toBe(IMAGES[1].alt)
  })

  it('shows correct count (2 / 3)', () => {
    globalThis.Lightbox.open(IMAGES, 1)
    expect(document.getElementById('lbCount').textContent).toBe('2 / 3')
  })

  it('shows count (1 / 3) for first image', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    expect(document.getElementById('lbCount').textContent).toBe('1 / 3')
  })

  it('locks body scroll', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    expect(document.body.style.overflow).toBe('hidden')
  })
})

describe('Lightbox.close', () => {
  it('removes "open" class', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    globalThis.Lightbox.close()
    expect(document.getElementById('lightbox').classList.contains('open')).toBe(false)
  })

  it('restores body scroll', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    globalThis.Lightbox.close()
    expect(document.body.style.overflow).toBe('')
  })

  it('close button closes lightbox', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    document.getElementById('lbClose').click()
    expect(document.getElementById('lightbox').classList.contains('open')).toBe(false)
  })

  it('clicking backdrop (box itself) closes lightbox', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    const box = document.getElementById('lightbox')
    const e = new MouseEvent('click', { bubbles: true })
    Object.defineProperty(e, 'target', { value: box })
    box.dispatchEvent(e)
    expect(box.classList.contains('open')).toBe(false)
  })
})

describe('Navigation', () => {
  it('next button advances to next image', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    document.getElementById('lbNext').click()
    expect(document.getElementById('lbAlt').textContent).toBe('Ocean')
    expect(document.getElementById('lbCount').textContent).toBe('2 / 3')
  })

  it('next wraps around from last to first', () => {
    globalThis.Lightbox.open(IMAGES, 2)
    document.getElementById('lbNext').click()
    expect(document.getElementById('lbAlt').textContent).toBe('Mountain')
    expect(document.getElementById('lbCount').textContent).toBe('1 / 3')
  })

  it('prev button goes to previous image', () => {
    globalThis.Lightbox.open(IMAGES, 1)
    document.getElementById('lbPrev').click()
    expect(document.getElementById('lbAlt').textContent).toBe('Mountain')
  })

  it('prev wraps around from first to last', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    document.getElementById('lbPrev').click()
    expect(document.getElementById('lbAlt').textContent).toBe('Desert')
  })
})

describe('Keyboard navigation', () => {
  it('ArrowRight advances to next', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(document.getElementById('lbAlt').textContent).toBe('Ocean')
  })

  it('ArrowLeft goes to previous', () => {
    globalThis.Lightbox.open(IMAGES, 1)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
    expect(document.getElementById('lbAlt').textContent).toBe('Mountain')
  })

  it('Escape closes lightbox', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(document.getElementById('lightbox').classList.contains('open')).toBe(false)
  })

  it('keyboard does nothing when lightbox is closed', () => {
    // No open call — should not throw
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    expect(document.getElementById('lbCount').textContent).toBe('')
  })
})

describe('Touch swipe', () => {
  function fireTouchEvent(type, screenX) {
    // Create a synthetic touch event jsdom understands
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'changedTouches', {
      value: [{ screenX }],
    })
    return event
  }

  it('swipe left (negative diff) advances to next', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    const box = document.getElementById('lightbox')
    box.dispatchEvent(fireTouchEvent('touchstart', 300))
    box.dispatchEvent(fireTouchEvent('touchend', 200))
    expect(document.getElementById('lbAlt').textContent).toBe('Ocean')
  })

  it('swipe right (positive diff) goes to previous', () => {
    globalThis.Lightbox.open(IMAGES, 1)
    const box = document.getElementById('lightbox')
    box.dispatchEvent(fireTouchEvent('touchstart', 200))
    box.dispatchEvent(fireTouchEvent('touchend', 300))
    expect(document.getElementById('lbAlt').textContent).toBe('Mountain')
  })

  it('small swipe (less than 50px) does not navigate', () => {
    globalThis.Lightbox.open(IMAGES, 0)
    const box = document.getElementById('lightbox')
    box.dispatchEvent(fireTouchEvent('touchstart', 200))
    box.dispatchEvent(fireTouchEvent('touchend', 230))
    expect(document.getElementById('lbAlt').textContent).toBe('Mountain')
  })
})

describe('Image with no alt text', () => {
  it('shows empty string for missing alt', () => {
    globalThis.Lightbox.open([{ src: 'http://x.com/1.webp' }], 0)
    expect(document.getElementById('lbAlt').textContent).toBe('')
    expect(document.getElementById('lbImage').alt).toBe('')
  })
})
