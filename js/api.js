/* ────────────────────────────────────────────────────────────
   Public API Client
   Fetches gallery data from the Cloudflare Worker.
   Set WORKER_URL to your deployed Worker URL.
   ──────────────────────────────────────────────────────────── */

const WORKER_URL = 'https://your-worker-name.your-subdomain.workers.dev';

async function fetchGalleries() {
  const res = await fetch(WORKER_URL + '/api/galleries');
  if (!res.ok) throw new Error('Failed to load galleries');
  return res.json(); // { galleries: [...] }
}

async function fetchGallery(id) {
  const res = await fetch(WORKER_URL + '/api/gallery/' + id);
  if (!res.ok) throw new Error('Gallery not found');
  return res.json(); // { id, title, category, images: [...] }
}

async function fetchFavorites() {
  const res = await fetch(WORKER_URL + '/api/favorites');
  if (!res.ok) throw new Error('Failed to load favorites');
  return res.json(); // { images: [...] }
}
