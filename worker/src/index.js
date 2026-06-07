/**
 * Cloudflare Photo Gallery — Worker API
 *
 * Public:  GET /api/galleries, GET /api/gallery/:id, GET /api/favorites
 * Admin:   POST /api/admin/login
 *          GET|POST /api/admin/galleries
 *          PUT|DELETE /api/admin/galleries/:id
 *          PUT /api/admin/galleries/:id/cover
 *          POST /api/admin/galleries/reorder
 *          POST /api/admin/upload
 *          PUT|DELETE /api/admin/images/:id
 *          POST /api/admin/images/reorder
 *          POST /api/admin/ai-caption
 */

import { timingSafeEqual } from 'node:crypto';

const CORS_METHODS = 'GET,POST,PUT,DELETE,OPTIONS';
const CORS_HEADERS = 'Content-Type,Authorization';
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

function corsHeaders(request, env, isAdminRoute = false) {
  const origin = request.headers.get('Origin') || '';
  const allowed = env.SITE_ORIGIN || '';
  if (!allowed) {
    console.warn('SITE_ORIGIN is not set — CORS is unrestricted (dev mode only)');
  }
  // Admin routes: never reflect an arbitrary origin — require explicit SITE_ORIGIN match.
  // Public routes: fall back to '*' only when SITE_ORIGIN is unset (dev mode).
  let allowedOrigin;
  if (allowed) {
    allowedOrigin = origin === allowed ? origin : allowed;
  } else if (isAdminRoute) {
    // No SITE_ORIGIN + admin route: do not add a permissive ACAO header.
    allowedOrigin = null;
  } else {
    allowedOrigin = '*';
  }
  const headers = {
    'Access-Control-Allow-Methods': CORS_METHODS,
    'Access-Control-Allow-Headers': CORS_HEADERS,
    'Vary': 'Origin',
  };
  if (allowedOrigin) headers['Access-Control-Allow-Origin'] = allowedOrigin;
  return headers;
}

// Validates that a gallery/image ID is a safe slug — prevents path traversal.
function isValidId(id) {
  return typeof id === 'string' && /^[\w-]{1,64}$/.test(id);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isAdminRoute = url.pathname.startsWith('/api/admin/');
    const cors = corsHeaders(request, env, isAdminRoute);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const path = url.pathname;
    let response;
    try {
      // Public routes
      if (path === '/api/galleries' && request.method === 'GET') response = await getGalleries(env);
      else if (path.startsWith('/api/gallery/') && request.method === 'GET') {
        const id = path.slice(13);
        if (!isValidId(id)) response = json({ error: 'Invalid gallery id' }, 400);
        else response = await getGallery(env, id);
      }
      else if (path === '/api/favorites' && request.method === 'GET') response = await getFavorites(env);
      // Auth
      else if (path === '/api/admin/login' && request.method === 'POST') response = await login(request, env);
      // Admin routes
      else if (path.startsWith('/api/admin/')) {
        if (!await verifyToken(request, env)) response = json({ error: 'Unauthorized' }, 401);
        else response = await adminRouter(request, env, path);
      }
      else response = json({ error: 'Not found' }, 404);
    } catch (err) {
      console.error(err);
      response = json({ error: 'Server error' }, 500);
    }

    // Apply dynamic CORS + security headers to all responses
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    return new Response(response.body, { status: response.status, headers });
  }
};

async function adminRouter(request, env, path) {
  const m = request.method;
  if (path === '/api/admin/galleries') {
    if (m === 'GET') return adminGetGalleries(env);
    if (m === 'POST') return createGallery(request, env);
  }
  const galMatch = path.match(/^\/api\/admin\/galleries\/([\w-]+)$/);
  if (galMatch) {
    const id = galMatch[1];
    if (m === 'PUT') return updateGallery(request, env, id);
    if (m === 'DELETE') return deleteGallery(env, id);
  }
  const coverMatch = path.match(/^\/api\/admin\/galleries\/([\w-]+)\/cover$/);
  if (coverMatch && m === 'PUT') return setCover(request, env, coverMatch[1]);
  if (path === '/api/admin/galleries/reorder' && m === 'POST') return reorderGalleries(request, env);
  if (path === '/api/admin/upload' && m === 'POST') return uploadImage(request, env);
  const imgMatch = path.match(/^\/api\/admin\/images\/([\w-]+)$/);
  if (imgMatch) {
    const id = imgMatch[1];
    if (m === 'PUT') return updateImage(request, env, id);
    if (m === 'DELETE') return deleteImage(env, id);
  }
  if (path === '/api/admin/images/reorder' && m === 'POST') return reorderImages(request, env);
  if (path === '/api/admin/ai-caption' && m === 'POST') return generateCaption(request, env);
  return json({ error: 'Not found' }, 404);
}

// ─── AUTH ─────────────────────────────────────────────────────
// Rate limiting for this endpoint is enforced at the Cloudflare WAF layer.
// Dashboard: Security → WAF → Rate limiting rules → /api/admin/login (10 req/min).
async function login(request, env) {
  const { password } = await request.json();
  const enc = new TextEncoder();
  const provided = enc.encode(typeof password === 'string' ? password : '');
  const expected = enc.encode(env.ADMIN_PASSWORD || '');
  // timingSafeEqual requires equal-length buffers; pad the shorter one so length
  // mismatch doesn't short-circuit, but still return false for mismatches.
  const maxLen = Math.max(provided.byteLength, expected.byteLength);
  const a = new Uint8Array(maxLen);
  const b = new Uint8Array(maxLen);
  a.set(provided);
  b.set(expected);
  const match = timingSafeEqual(a, b) && provided.byteLength === expected.byteLength;
  if (!match) return json({ error: 'Invalid password' }, 401);
  const token = await signToken({ role: 'admin', exp: Date.now() + 86400000 }, env.JWT_SECRET);
  return json({ token });
}

async function verifyToken(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  try {
    const payload = await verifyJWT(auth.slice(7), env.JWT_SECRET);
    return payload?.exp > Date.now() ? payload : null;
  } catch { return null; }
}

async function signToken(payload, secret) {
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify(payload));
  const s = await hmacSign(`${h}.${p}`, secret);
  return `${h}.${p}.${s}`;
}

async function verifyJWT(token, secret) {
  const [h, p, s] = token.split('.');
  if (!h || !p || !s) return null;
  const expectedBuf = await hmacSignRaw(`${h}.${p}`, secret);
  let providedBuf;
  try {
    providedBuf = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  } catch { return null; }
  if (expectedBuf.byteLength !== providedBuf.byteLength) return null;
  if (!timingSafeEqual(new Uint8Array(expectedBuf), providedBuf)) return null;
  try {
    return JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
  } catch { return null; }
}

async function hmacSignRaw(data, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return await crypto.subtle.sign('HMAC', key, enc.encode(data));
}

async function hmacSign(data, secret) {
  return b64u(await hmacSignRaw(data, secret));
}

function b64u(data) {
  const s = typeof data === 'string' ? data : String.fromCharCode(...new Uint8Array(data));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

// ─── PUBLIC ───────────────────────────────────────────────────
async function getGalleries(env) {
  const { results } = await env.DB.prepare(`
    SELECT g.id, g.title, g.category, g.cover_image_id, g.sort_order,
           COUNT(i.id) as image_count
    FROM galleries g LEFT JOIN images i ON i.gallery_id = g.id
    GROUP BY g.id ORDER BY g.category, g.sort_order, g.title
  `).all();
  return json({ galleries: results.map(g => ({
    ...g, image_count: Number(g.image_count),
    cover_url: g.cover_image_id ? photoUrl(env, g.id, g.cover_image_id) : null,
    cover_thumb_url: g.cover_image_id ? thumbUrl(env, g.id, g.cover_image_id) : null,
  }))});
}

async function getGallery(env, id) {
  const gallery = await env.DB.prepare('SELECT * FROM galleries WHERE id = ?').bind(id).first();
  if (!gallery) return json({ error: 'Not found' }, 404);
  const { results: images } = await env.DB.prepare(
    'SELECT * FROM images WHERE gallery_id = ? ORDER BY sort_order, created_at'
  ).bind(id).all();
  return json({ ...gallery, images: images.map(img => imageRow(env, img)) });
}

async function getFavorites(env) {
  const { results } = await env.DB.prepare(`
    SELECT i.*, g.title as gallery_title FROM images i
    JOIN galleries g ON g.id = i.gallery_id
    WHERE i.favorite = 1 ORDER BY i.gallery_id, i.sort_order
  `).all();
  return json({ images: results.map(img => ({
    ...imageRow(env, img), gallery_title: img.gallery_title,
  }))});
}

// ─── ADMIN: GALLERIES ─────────────────────────────────────────
async function adminGetGalleries(env) {
  const { results } = await env.DB.prepare(`
    SELECT g.*, COUNT(i.id) as image_count FROM galleries g
    LEFT JOIN images i ON i.gallery_id = g.id
    GROUP BY g.id ORDER BY g.sort_order, g.title
  `).all();
  return json({ galleries: results.map(g => ({
    ...g, image_count: Number(g.image_count),
    cover_url: g.cover_image_id ? photoUrl(env, g.id, g.cover_image_id) : null,
    cover_thumb_url: g.cover_image_id ? thumbUrl(env, g.id, g.cover_image_id) : null,
  }))});
}

async function createGallery(request, env) {
  const { title, category } = await request.json();
  if (!title || !category) return json({ error: 'title and category required' }, 400);
  const id = slugify(title);
  const existing = await env.DB.prepare('SELECT id FROM galleries WHERE id = ?').bind(id).first();
  if (existing) return json({ error: 'Gallery already exists' }, 409);
  const { results } = await env.DB.prepare('SELECT MAX(sort_order) as m FROM galleries').all();
  const sort_order = (results[0]?.m ?? -1) + 1;
  await env.DB.prepare('INSERT INTO galleries (id,title,category,sort_order) VALUES (?,?,?,?)')
    .bind(id, title, category, sort_order).run();
  return json({ id, title, category, sort_order, image_count: 0 }, 201);
}

async function updateGallery(request, env, id) {
  const body = await request.json();
  const sets = []; const vals = [];
  if (body.title) { sets.push('title=?'); vals.push(body.title); }
  if (body.category) { sets.push('category=?'); vals.push(body.category); }
  if (!sets.length) return json({ error: 'nothing to update' }, 400);
  sets.push("updated_at=datetime('now')");
  vals.push(id);
  await env.DB.prepare(`UPDATE galleries SET ${sets.join(',')} WHERE id=?`).bind(...vals).run();
  return json({ ok: true });
}

async function deleteGallery(env, id) {
  const { results: imgs } = await env.DB.prepare('SELECT id FROM images WHERE gallery_id=?').bind(id).all();
  await Promise.all(imgs.flatMap(i => [
    env.PHOTOS.delete(`galleries/${id}/${i.id}.webp`),
    env.PHOTOS.delete(`galleries/${id}/${i.id}_thumb.webp`),
  ]));
  await env.DB.prepare('DELETE FROM galleries WHERE id=?').bind(id).run();
  return json({ ok: true });
}

async function setCover(request, env, galleryId) {
  const { image_id } = await request.json();
  await env.DB.prepare('UPDATE galleries SET cover_image_id=? WHERE id=?').bind(image_id, galleryId).run();
  return json({ ok: true });
}

async function reorderGalleries(request, env) {
  const { order } = await request.json();
  if (!Array.isArray(order) || order.length === 0) return json({ error: 'order must be a non-empty array' }, 400);
  if (order.length > 500) return json({ error: 'order array too large' }, 400);
  await env.DB.batch(order.map((id, i) =>
    env.DB.prepare('UPDATE galleries SET sort_order=? WHERE id=?').bind(i, id)
  ));
  return json({ ok: true });
}

// ─── ADMIN: IMAGES ────────────────────────────────────────────
async function uploadImage(request, env) {
  const fd = await request.formData();
  const galleryId = fd.get('gallery_id');
  const display   = fd.get('display');
  const thumb     = fd.get('thumb');
  const altText   = fd.get('alt_text') || '';
  const width     = parseInt(fd.get('width') || '0', 10);
  const height    = parseInt(fd.get('height') || '0', 10);

  if (!galleryId || !display || !thumb) return json({ error: 'gallery_id, display, and thumb required' }, 400);
  // Check actual blob sizes — Content-Length is not trustworthy.
  if (display.size > MAX_UPLOAD_BYTES || thumb.size > MAX_UPLOAD_BYTES) {
    return json({ error: 'File too large (max 15 MB)' }, 413);
  }
  const gallery = await env.DB.prepare('SELECT * FROM galleries WHERE id=?').bind(galleryId).first();
  if (!gallery) return json({ error: 'Gallery not found' }, 404);

  const id = crypto.randomUUID();
  const { results } = await env.DB.prepare('SELECT MAX(sort_order) as m FROM images WHERE gallery_id=?').bind(galleryId).all();
  const sort_order = (results[0]?.m ?? -1) + 1;

  await Promise.all([
    env.PHOTOS.put(`galleries/${galleryId}/${id}.webp`, display.stream(),
      { httpMetadata: { contentType: display.type || 'image/webp' } }),
    env.PHOTOS.put(`galleries/${galleryId}/${id}_thumb.webp`, thumb.stream(),
      { httpMetadata: { contentType: thumb.type || 'image/webp' } }),
  ]);

  try {
    await env.DB.prepare('INSERT INTO images (id,gallery_id,alt_text,sort_order,width,height) VALUES (?,?,?,?,?,?)')
      .bind(id, galleryId, altText, sort_order, width, height).run();
  } catch (dbErr) {
    // Roll back the R2 writes to avoid orphaned objects.
    await Promise.all([
      env.PHOTOS.delete(`galleries/${galleryId}/${id}.webp`),
      env.PHOTOS.delete(`galleries/${galleryId}/${id}_thumb.webp`),
    ]);
    throw dbErr;
  }

  if (!gallery.cover_image_id) {
    await env.DB.prepare('UPDATE galleries SET cover_image_id=? WHERE id=?').bind(id, galleryId).run();
  }

  return json({ id, gallery_id: galleryId, src: photoUrl(env, galleryId, id),
    thumb: thumbUrl(env, galleryId, id), alt: altText, favorite: false, sort_order }, 201);
}

async function updateImage(request, env, id) {
  const body = await request.json();
  const sets = []; const vals = [];
  if (body.alt_text !== undefined) { sets.push('alt_text=?'); vals.push(body.alt_text); }
  if (body.favorite !== undefined) { sets.push('favorite=?'); vals.push(body.favorite ? 1 : 0); }
  if (!sets.length) return json({ error: 'nothing to update' }, 400);
  vals.push(id);
  await env.DB.prepare(`UPDATE images SET ${sets.join(',')} WHERE id=?`).bind(...vals).run();
  return json({ ok: true });
}

async function deleteImage(env, id) {
  const img = await env.DB.prepare('SELECT gallery_id FROM images WHERE id=?').bind(id).first();
  if (!img) return json({ error: 'Not found' }, 404);
  await env.DB.prepare('UPDATE galleries SET cover_image_id=NULL WHERE id=? AND cover_image_id=?')
    .bind(img.gallery_id, id).run();
  await Promise.all([
    env.PHOTOS.delete(`galleries/${img.gallery_id}/${id}.webp`),
    env.PHOTOS.delete(`galleries/${img.gallery_id}/${id}_thumb.webp`),
  ]);
  await env.DB.prepare('DELETE FROM images WHERE id=?').bind(id).run();
  return json({ ok: true });
}

async function reorderImages(request, env) {
  const { gallery_id, order } = await request.json();
  if (!gallery_id || !isValidId(gallery_id)) return json({ error: 'Invalid or missing gallery_id' }, 400);
  if (!Array.isArray(order) || order.length === 0) return json({ error: 'order must be a non-empty array' }, 400);
  if (order.length > 500) return json({ error: 'order array too large' }, 400);
  await env.DB.batch(order.map((id, i) =>
    env.DB.prepare('UPDATE images SET sort_order=? WHERE id=? AND gallery_id=?').bind(i, id, gallery_id)
  ));
  return json({ ok: true });
}

// ─── AI CAPTION ───────────────────────────────────────────────
async function generateCaption(request, env) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'ANTHROPIC_API_KEY not configured' }, 503);
  const { image_id, gallery_id, hint: rawHint } = await request.json();
  if (!isValidId(gallery_id) || !isValidId(image_id)) return json({ error: 'Invalid gallery_id or image_id' }, 400);
  // Sanitize hint: truncate and strip characters that could affect prompt structure
  const hint = rawHint ? String(rawHint).slice(0, 200).replace(/["\\\n\r]/g, ' ') : null;
  const obj = await env.PHOTOS.get(`galleries/${gallery_id}/${image_id}_thumb.webp`);
  if (!obj) return json({ error: 'Image not found' }, 404);
  const mediaType = obj.httpMetadata?.contentType || 'image/webp';
  const bytes = new Uint8Array(await obj.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  const b64 = btoa(binary);
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 30,
      system: 'Write a 5-10 word caption for a professional photographer\'s portfolio image. Be specific and evocative. No punctuation. No "A photo of" preamble. If the photographer provides a subject hint, you MUST include that subject in the caption. Examples: "Golden light over misty Alaskan peaks", "Diver silhouetted against coral reef".',
      messages: [{ role: 'user', content: [
        { type: 'image', source: { type: 'base64', media_type: mediaType, data: b64 } },
        { type: 'text', text: hint ? `The subject is: ${hint}. Write a caption that includes this subject.` : 'Write the caption.' },
      ]}],
    }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    return json({ error: 'AI API error', status: res.status, detail: errBody }, 502);
  }
  const data = await res.json();
  if (!data.content?.length || !data.content[0].text) {
    return json({ error: 'Caption unavailable — empty response from AI' }, 502);
  }
  return json({ caption: data.content[0].text.trim() });
}

// ─── HELPERS ──────────────────────────────────────────────────
function imageRow(env, img) {
  return {
    id: img.id, gallery_id: img.gallery_id,
    src: photoUrl(env, img.gallery_id, img.id),
    thumb: thumbUrl(env, img.gallery_id, img.id),
    alt: img.alt_text, favorite: img.favorite === 1,
    sort_order: img.sort_order, width: img.width, height: img.height,
  };
}
function photoUrl(env, gid, iid) { return `${env.PHOTOS_BASE_URL}/galleries/${gid}/${iid}.webp`; }
function thumbUrl(env, gid, iid) { return `${env.PHOTOS_BASE_URL}/galleries/${gid}/${iid}_thumb.webp`; }
function slugify(s) { return s.toLowerCase().trim().replace(/[^\w\s-]/g,'').replace(/[\s_-]+/g,'-').replace(/^-+|-+$/g,''); }
function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }); }
