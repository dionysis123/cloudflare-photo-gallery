/**
 * Tests for js/api.js — public fetch client
 * The file defines globals via plain script; we eval it here.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dir = dirname(fileURLToPath(import.meta.url))
const src = readFileSync(join(__dir, '../js/api.js'), 'utf-8')

// Eval puts WORKER_URL, fetchGalleries, fetchGallery, fetchFavorites into globalThis
// Use indirect eval to operate in global scope
;(0, eval)(src)

describe('fetchGalleries', () => {
  afterEach(() => vi.restoreAllMocks())

  it('calls correct endpoint', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ galleries: [] }) })
    await globalThis.fetchGalleries()
    expect(fetch).toHaveBeenCalledWith('https://your-worker-name.your-subdomain.workers.dev/api/galleries')
  })

  it('returns gallery data', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ galleries: [{ id: 'alaska', title: 'Alaska' }] }),
    })
    const result = await globalThis.fetchGalleries()
    expect(result.galleries).toHaveLength(1)
    expect(result.galleries[0].id).toBe('alaska')
  })

  it('throws on non-ok response', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false })
    await expect(globalThis.fetchGalleries()).rejects.toThrow('Failed to load galleries')
  })

  it('throws on network error', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network down'))
    await expect(globalThis.fetchGalleries()).rejects.toThrow('Network down')
  })
})

describe('fetchGallery', () => {
  afterEach(() => vi.restoreAllMocks())

  it('calls correct endpoint with id', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'alaska', title: 'Alaska', images: [] }),
    })
    await globalThis.fetchGallery('alaska')
    expect(fetch).toHaveBeenCalledWith('https://your-worker-name.your-subdomain.workers.dev/api/gallery/alaska')
  })

  it('returns gallery with images', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'alaska', title: 'Alaska', images: [{ id: 'img1' }] }),
    })
    const result = await globalThis.fetchGallery('alaska')
    expect(result.images).toHaveLength(1)
  })

  it('throws on not found', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false })
    await expect(globalThis.fetchGallery('notexist')).rejects.toThrow('Gallery not found')
  })
})

describe('fetchFavorites', () => {
  afterEach(() => vi.restoreAllMocks())

  it('calls correct endpoint', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ images: [] }) })
    await globalThis.fetchFavorites()
    expect(fetch).toHaveBeenCalledWith('https://your-worker-name.your-subdomain.workers.dev/api/favorites')
  })

  it('returns images array', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ images: [{ id: 'img1', src: 'http://x.com/1.webp' }] }),
    })
    const result = await globalThis.fetchFavorites()
    expect(result.images).toHaveLength(1)
  })

  it('throws on failure', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false })
    await expect(globalThis.fetchFavorites()).rejects.toThrow('Failed to load favorites')
  })
})
