import { vi } from 'vitest'

// IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation((cb) => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}))

// matchMedia
global.matchMedia = vi.fn().mockImplementation((query) => ({
  matches: false,
  media: query,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}))

// localStorage
let _store = {}
global.localStorage = {
  getItem: vi.fn((k) => _store[k] ?? null),
  setItem: vi.fn((k, v) => { _store[k] = String(v) }),
  removeItem: vi.fn((k) => { delete _store[k] }),
  clear: vi.fn(() => { _store = {} }),
}
