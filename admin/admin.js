/* ────────────────────────────────────────────────────────────
   Admin Panel — Cloudflare Photo Gallery
   ──────────────────────────────────────────────────────────── */

function isValidApiUrl(url) {
  return typeof url === 'string' &&
    (url.startsWith('https://') || url.startsWith('http://localhost'));
}

let storedApiUrl = localStorage.getItem('gallery_api_url') || '';
if (storedApiUrl && !isValidApiUrl(storedApiUrl)) {
  console.warn('Stored API URL failed validation — clearing it.');
  localStorage.removeItem('gallery_api_url');
  storedApiUrl = '';
}
let API_URL = storedApiUrl;
let token = localStorage.getItem('gallery_admin_token') || '';
let galleries = [];
let currentGallery = null;
let pendingUploads = [];
let editingImageId = null;

// ─── API CLIENT ───────────────────────────────────────────────
async function api(method, path, body = null, isForm = false) {
  const opts = { method, headers: { Authorization: 'Bearer ' + token } };
  if (body && !isForm) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  } else if (body && isForm) {
    opts.body = body;
  }
  const res = await fetch(API_URL + path, opts);
  if (res.status === 401) { logout(); return null; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ─── AUTH ─────────────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const pw = document.getElementById('passwordInput').value;
  const errEl = document.getElementById('loginError');
  const btn = document.getElementById('loginBtn');
  if (!API_URL) {
    const url = prompt('Enter your Worker URL (e.g. https://your-worker-name.your-subdomain.workers.dev)');
    if (!url) return;
    const trimmed = url.trim();
    if (!isValidApiUrl(trimmed)) {
      errEl.hidden = false;
      errEl.textContent = 'Invalid Worker URL — must start with https:// (or http://localhost for dev).';
      return;
    }
    API_URL = trimmed;
    localStorage.setItem('gallery_api_url', API_URL);
  }
  btn.textContent = 'Signing in…'; btn.disabled = true;
  try {
    const res = await fetch(API_URL + '/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    });
    if (!res.ok) { errEl.hidden = false; return; }
    const { token: t } = await res.json();
    token = t;
    localStorage.setItem('gallery_admin_token', t);
    errEl.hidden = true;
    showApp();
  } catch { errEl.hidden = false; }
  finally { btn.textContent = 'Sign In'; btn.disabled = false; }
});

function logout() {
  localStorage.removeItem('gallery_admin_token');
  token = '';
  document.getElementById('app').hidden = true;
  document.getElementById('loginScreen').hidden = false;
}

document.getElementById('logoutBtn').addEventListener('click', logout);

async function showApp() {
  document.getElementById('loginScreen').hidden = true;
  document.getElementById('app').hidden = false;
  await loadGalleries();
  renderGalleryList();
}

if (token && API_URL) showApp().catch(logout);

// ─── NAVIGATION ───────────────────────────────────────────────
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    item.classList.add('active');
    document.getElementById('view' + capitalize(item.dataset.view)).classList.add('active');
    // Clear completed/done uploads from quick upload queue on nav switch
    pendingUploads = pendingUploads.filter(u => u.status !== 'done');
    document.querySelectorAll('#quickUploadQueue .upload-item').forEach(row => {
      const statusEl = row.querySelector('.upload-item-status');
      if (statusEl?.classList.contains('done')) row.remove();
    });
    if (!document.querySelectorAll('#quickUploadQueue .upload-item').length) {
      document.getElementById('quickUploadActions').hidden = true;
    }
  });
});

// ─── GALLERIES ────────────────────────────────────────────────
async function loadGalleries() {
  const data = await api('GET', '/api/admin/galleries');
  if (data) galleries = data.galleries;
}

function populateCategorySuggestions() {
  const datalist = document.getElementById('categorySuggestions');
  while (datalist.firstChild) datalist.removeChild(datalist.firstChild);
  const cats = [...new Set(galleries.map(g => g.category).filter(Boolean))].sort();
  cats.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    datalist.appendChild(opt);
  });
}

function renderGalleryList() {
  const list = document.getElementById('galleryList');
  document.getElementById('galleryDetail').hidden = true;
  list.hidden = false;
  document.getElementById('galleriesHeading').textContent = 'Galleries';
  list.textContent = '';

  // Populate quick-upload select and category datalist
  const sel = document.getElementById('quickGallerySelect');
  sel.textContent = '';
  galleries.forEach(g => {
    const opt = document.createElement('option');
    opt.value = g.id;
    opt.textContent = g.title + ' (' + g.category + ')';
    sel.appendChild(opt);
  });
  populateCategorySuggestions();

  if (!galleries.length) {
    const empty = el('div', 'empty-state');
    empty.textContent = 'No galleries yet. Create your first one.';
    list.appendChild(empty);
    return;
  }
  galleries.forEach(g => {
    const card = el('div', 'gallery-card');
    const cover = el('div', 'gallery-card-cover');
    if (g.cover_thumb_url) {
      const img = document.createElement('img');
      img.src = g.cover_thumb_url;
      img.alt = g.title;
      img.draggable = false;
      cover.appendChild(img);
    }
    const body = el('div', 'gallery-card-body');
    const title = el('div', 'gallery-card-title');
    title.textContent = g.title;
    const meta = el('div', 'gallery-card-meta');
    meta.textContent = g.image_count + ' photo' + (g.image_count !== 1 ? 's' : '');
    const cat = el('div', 'gallery-card-category');
    cat.textContent = g.category;
    body.appendChild(title); body.appendChild(meta); body.appendChild(cat);
    card.appendChild(cover); card.appendChild(body);
    card.addEventListener('click', () => openGalleryDetail(g.id));
    list.appendChild(card);
  });
}

document.getElementById('newGalleryBtn').addEventListener('click', () => openGalleryModal(null));
document.getElementById('modalCancelBtn').addEventListener('click', closeGalleryModal);
document.getElementById('modalSaveBtn').addEventListener('click', saveGallery);

function openGalleryModal(galleryId) {
  const m = document.getElementById('galleryModal');
  document.getElementById('modalTitle').textContent = galleryId ? 'Edit Gallery' : 'New Gallery';
  const existing = galleries.find(g => g.id === galleryId);
  document.getElementById('modalGalleryTitle').value = existing?.title || '';
  document.getElementById('modalGalleryCategory').value = existing?.category || '';
  m.dataset.editId = galleryId || '';
  m.hidden = false;
  document.getElementById('modalGalleryTitle').focus();
}

document.getElementById('modalGalleryTitle').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); saveGallery(); }
});
document.getElementById('modalGalleryCategory').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); setTimeout(saveGallery, 0); }
});
function closeGalleryModal() { document.getElementById('galleryModal').hidden = true; }

async function saveGallery() {
  const title = document.getElementById('modalGalleryTitle').value.trim();
  const category = document.getElementById('modalGalleryCategory').value.trim();
  const editId = document.getElementById('galleryModal').dataset.editId;
  if (!title) return toast('Title is required', true);
  if (!category) return toast('Category / Area is required', true);
  try {
    if (editId) await api('PUT', '/api/admin/galleries/' + editId, { title, category });
    else await api('POST', '/api/admin/galleries', { title, category });
    closeGalleryModal();
    await loadGalleries();
    renderGalleryList();
    toast('Gallery saved');
  } catch (err) { toast(err.message, true); }
}

// ─── GALLERY DETAIL ───────────────────────────────────────────
async function openGalleryDetail(galleryId) {
  document.getElementById('galleryList').hidden = true;
  document.getElementById('galleryDetail').hidden = false;
  document.getElementById('galleriesHeading').textContent = '';
  const data = await api('GET', '/api/gallery/' + galleryId);
  if (!data) return;
  currentGallery = data;
  document.getElementById('detailGalleryName').textContent = data.title;
  renderPhotoGrid(data.images);
}

document.getElementById('backToListBtn').addEventListener('click', async () => {
  document.getElementById('uploadZone').hidden = true;
  pendingUploads = [];
  document.getElementById('uploadQueue').textContent = '';
  document.getElementById('uploadActions').hidden = true;
  currentGallery = null;
  await loadGalleries();
  renderGalleryList();
});

document.getElementById('editGalleryBtn').addEventListener('click', () => {
  if (currentGallery) openGalleryModal(currentGallery.id);
});

document.getElementById('deleteGalleryBtn').addEventListener('click', async () => {
  if (!currentGallery || !confirm('Delete "' + currentGallery.title + '" and all photos? This cannot be undone.')) return;
  try {
    await api('DELETE', '/api/admin/galleries/' + currentGallery.id);
    toast('Gallery deleted');
    document.getElementById('backToListBtn').click();
  } catch (err) { toast(err.message, true); }
});

document.getElementById('addPhotosBtn').addEventListener('click', () => {
  const zone = document.getElementById('uploadZone');
  zone.hidden = !zone.hidden;
  if (!zone.hidden) initDropZone('dropArea', 'fileInput', 'uploadQueue', 'uploadActions');
});

document.getElementById('cancelUploadBtn').addEventListener('click', () => {
  document.getElementById('uploadZone').hidden = true;
  pendingUploads = [];
  document.getElementById('uploadQueue').textContent = '';
});

document.getElementById('uploadAllBtn').addEventListener('click', () => uploadAll('uploadQueue'));

// ─── QUICK UPLOAD VIEW ────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  initDropZone('quickDropArea', 'quickFileInput', 'quickUploadQueue', 'quickUploadActions');
  document.getElementById('apiUrlInput').value = API_URL;
});

document.getElementById('uploadNewGalleryBtn').addEventListener('click', () => openGalleryModal(null));

document.getElementById('quickUploadAllBtn').addEventListener('click', () => {
  const gid = document.getElementById('quickGallerySelect').value;
  if (!gid) return toast('Select a gallery first', true);
  uploadAll('quickUploadQueue', gid);
});

// ─── DROP ZONE ────────────────────────────────────────────────
function initDropZone(dropId, inputId, queueId, actionsId) {
  const drop = document.getElementById(dropId);
  const input = document.getElementById(inputId);
  if (!drop || !input) return;
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('drag-over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('drag-over'));
  drop.addEventListener('drop', e => {
    e.preventDefault(); drop.classList.remove('drag-over');
    addFiles(Array.from(e.dataTransfer.files), queueId, actionsId);
  });
  input.addEventListener('change', () => {
    addFiles(Array.from(input.files), queueId, actionsId);
    input.value = '';
  });
  drop.addEventListener('click', (e) => { if (e.target.tagName !== 'LABEL') input.click(); });
}

async function addFiles(files, queueId, actionsId) {
  const imgs = files.filter(f => f.type.startsWith('image/'));
  if (!imgs.length) return;
  document.getElementById(actionsId).hidden = false;
  const queue = document.getElementById(queueId);
  for (const file of imgs) {
    const item = { file, displayBlob: null, thumbBlob: null, hint: '', status: 'pending', _statusEl: null };
    pendingUploads.push(item);
    const row = buildQueueRow(item);
    queue.appendChild(row);
    resizeImage(file, 2400, 0.85).then(b => { item.displayBlob = b; }).catch(err => {
      item.status = 'error'; setStatus(item, 'Resize failed — ' + err.message, 'error');
    });
    resizeImage(file, 900, 0.80).then(b => { item.thumbBlob = b; }).catch(err => {
      item.status = 'error'; setStatus(item, 'Resize failed — ' + err.message, 'error');
    });
  }
}

function buildQueueRow(item) {
  const row = el('div', 'upload-item');
  const thumb = document.createElement('img');
  thumb.className = 'upload-item-thumb';
  const thumbObjectUrl = URL.createObjectURL(item.file);
  item._thumbUrl = thumbObjectUrl;
  thumb.src = thumbObjectUrl;
  thumb.draggable = false;
  const info = el('div', 'upload-item-info');
  const name = el('div', 'upload-item-name');
  name.textContent = item.file.name;
  const hintWrap = el('div', 'upload-item-hint');
  const hintInput = document.createElement('input');
  hintInput.type = 'text';
  hintInput.placeholder = 'Brief hint for AI caption (e.g. "golden hour, Glacier NP")';
  hintInput.addEventListener('input', () => { item.hint = hintInput.value; });
  hintWrap.appendChild(hintInput);
  info.appendChild(name); info.appendChild(hintWrap);
  const status = el('span', 'upload-item-status');
  status.textContent = 'Ready';
  item._statusEl = status;
  const retry = document.createElement('button');
  retry.className = 'btn btn-sm';
  retry.textContent = 'Retry';
  retry.hidden = true;
  retry.addEventListener('click', () => {
    item.status = 'pending';
    retry.hidden = true;
    setStatus(item, 'Ready', '');
  });
  item._retryBtn = retry;

  const remove = document.createElement('button');
  remove.className = 'upload-item-remove';
  remove.textContent = '×';
  remove.setAttribute('aria-label', 'Remove');
  remove.addEventListener('click', () => {
    if (item._thumbUrl) URL.revokeObjectURL(item._thumbUrl);
    const idx = pendingUploads.indexOf(item);
    if (idx !== -1) pendingUploads.splice(idx, 1);
    row.remove();
  });
  row.appendChild(thumb); row.appendChild(info); row.appendChild(retry); row.appendChild(status); row.appendChild(remove);
  return row;
}

function setUploadBtnsDisabled(queueId, disabled) {
  const actionsId = queueId === 'uploadQueue' ? 'uploadActions' : 'quickUploadActions';
  const actions = document.getElementById(actionsId);
  if (!actions) return;
  actions.querySelectorAll('button').forEach(b => { b.disabled = disabled; });
  const uploadBtn = document.getElementById(queueId === 'uploadQueue' ? 'uploadAllBtn' : 'quickUploadAllBtn');
  if (uploadBtn) uploadBtn.textContent = disabled ? 'Uploading…' : 'Upload All';
}

async function uploadAll(queueId, overrideGalleryId) {
  const galleryId = overrideGalleryId || currentGallery?.id;
  if (!galleryId) return toast('No gallery selected', true);
  const toUpload = pendingUploads.filter(u => u.status === 'pending' || u.status === 'error');
  if (!toUpload.length) return;

  setUploadBtnsDisabled(queueId, true);

  for (const item of toUpload) {
    item.status = 'uploading';
    setStatus(item, 'Processing…', 'uploading');
    if (item._retryBtn) { item._retryBtn.hidden = true; }
    try {
      if (!item.displayBlob) item.displayBlob = await resizeImage(item.file, 2400, 0.85);
      if (!item.thumbBlob) item.thumbBlob = await resizeImage(item.file, 900, 0.80);
    } catch (resizeErr) {
      item.status = 'error';
      setStatus(item, 'Resize failed — ' + resizeErr.message, 'error');
      if (item._retryBtn) item._retryBtn.hidden = false;
      continue;
    }
    try {
      const { width, height } = await getImageDimensions(item.file);
      const fd = new FormData();
      fd.append('gallery_id', galleryId);
      fd.append('display', item.displayBlob, 'display.webp');
      fd.append('thumb', item.thumbBlob, 'thumb.webp');
      fd.append('alt_text', '');
      fd.append('width', String(width));
      fd.append('height', String(height));
      setStatus(item, 'Uploading…', 'uploading');
      const result = await api('POST', '/api/admin/upload', fd, true);
      if (!result) throw new Error('Upload failed');
      setStatus(item, 'Generating caption…', 'uploading');
      try {
        const cap = await api('POST', '/api/admin/ai-caption', {
          image_id: result.id, gallery_id: galleryId, hint: item.hint,
        });
        if (cap?.caption) {
          await api('PUT', '/api/admin/images/' + result.id, { alt_text: cap.caption });
          result.alt = cap.caption;
        }
      } catch { /* AI unavailable — user edits manually */ }
      item.status = 'done';
      setStatus(item, 'Done ✓', 'done');
      if (currentGallery?.id === galleryId) {
        currentGallery.images.push(result);
        renderPhotoGrid(currentGallery.images);
      }
    } catch (err) {
      item.status = 'error';
      setStatus(item, 'Failed — ' + err.message, 'error');
      if (item._retryBtn) item._retryBtn.hidden = false;
    }
  }

  pendingUploads.filter(u => u.status === 'done').forEach(u => {
    if (u._thumbUrl) URL.revokeObjectURL(u._thumbUrl);
  });
  pendingUploads = pendingUploads.filter(u => u.status !== 'done');
  setUploadBtnsDisabled(queueId, false);

  const failed = pendingUploads.filter(u => u.status === 'error').length;
  if (failed) toast(failed + ' photo' + (failed !== 1 ? 's' : '') + ' failed — click Retry to try again', true);
  else toast('Upload complete');
}

function setStatus(item, text, cls) {
  if (!item._statusEl) return;
  item._statusEl.textContent = text;
  item._statusEl.className = 'upload-item-status' + (cls ? ' ' + cls : '');
}

// ─── PHOTO GRID ───────────────────────────────────────────────
function renderPhotoGrid(images) {
  const grid = document.getElementById('photoGrid');
  document.getElementById('detailPhotoCount').textContent = images.length + ' photos';
  grid.textContent = '';
  images.forEach(img => {
    const card = el('div', 'photo-card' + (img.id === currentGallery?.cover_image_id ? ' is-cover' : ''));
    const wrap = el('div', 'photo-card-img');
    const imgEl = document.createElement('img');
    imgEl.src = img.thumb || img.src;
    imgEl.alt = img.alt || '';
    imgEl.draggable = false;
    wrap.appendChild(imgEl);
    const badges = el('div', 'photo-card-badges');
    if (img.id === currentGallery?.cover_image_id) {
      const b = el('span', 'badge badge-cover'); b.textContent = 'Cover'; badges.appendChild(b);
    }
    if (img.favorite) {
      const b = el('span', 'badge badge-fav'); b.textContent = '\u2605 Fav'; badges.appendChild(b);
    }
    const cap = el('div', 'photo-card-caption');
    cap.textContent = img.alt || '(no caption)';
    card.appendChild(wrap); card.appendChild(badges); card.appendChild(cap);
    card.addEventListener('click', () => openPhotoModal(img));
    card.addEventListener('dblclick', async (e) => {
      e.stopPropagation();
      if (!currentGallery) return;
      await api('PUT', '/api/admin/galleries/' + currentGallery.id + '/cover', { image_id: img.id });
      currentGallery.cover_image_id = img.id;
      renderPhotoGrid(currentGallery.images);
      toast('Cover image set');
    });
    grid.appendChild(card);
  });
}

// ─── PHOTO MODAL ──────────────────────────────────────────────
function openPhotoModal(img) {
  editingImageId = img.id;
  document.getElementById('photoModalImg').src = img.thumb || img.src;
  document.getElementById('photoAltText').value = img.alt || '';
  document.getElementById('photoFavorite').checked = img.favorite;
  document.getElementById('captionHint').value = '';
  document.getElementById('photoModal').hidden = false;
}

document.getElementById('photoCancelBtn').addEventListener('click', () => {
  document.getElementById('photoModal').hidden = true;
  editingImageId = null;
});

document.getElementById('setCoverBtn').addEventListener('click', async () => {
  if (!editingImageId || !currentGallery) return;
  try {
    await api('PUT', '/api/admin/galleries/' + currentGallery.id + '/cover', { image_id: editingImageId });
    currentGallery.cover_image_id = editingImageId;
    renderPhotoGrid(currentGallery.images);
    document.getElementById('photoModal').hidden = true;
    editingImageId = null;
    toast('Cover image set');
  } catch (err) { toast(err.message, true); }
});

document.getElementById('photoSaveBtn').addEventListener('click', async () => {
  if (!editingImageId) return;
  const altText = document.getElementById('photoAltText').value.trim();
  const favorite = document.getElementById('photoFavorite').checked;
  try {
    await api('PUT', '/api/admin/images/' + editingImageId, { alt_text: altText, favorite });
    const img = currentGallery.images.find(i => i.id === editingImageId);
    if (img) { img.alt = altText; img.favorite = favorite; }
    renderPhotoGrid(currentGallery.images);
    document.getElementById('photoModal').hidden = true;
    editingImageId = null;
    toast('Saved');
  } catch (err) { toast(err.message, true); }
});

document.getElementById('photoDeleteBtn').addEventListener('click', async () => {
  if (!editingImageId || !confirm('Delete this photo? This cannot be undone.')) return;
  try {
    await api('DELETE', '/api/admin/images/' + editingImageId);
    currentGallery.images = currentGallery.images.filter(i => i.id !== editingImageId);
    renderPhotoGrid(currentGallery.images);
    document.getElementById('photoModal').hidden = true;
    editingImageId = null;
    toast('Photo deleted');
  } catch (err) { toast(err.message, true); }
});

document.getElementById('generateCaptionBtn').addEventListener('click', async () => {
  if (!editingImageId || !currentGallery) return;
  const hint = document.getElementById('captionHint').value.trim();
  const btn = document.getElementById('generateCaptionBtn');
  btn.textContent = 'Generating…'; btn.disabled = true;
  try {
    const data = await api('POST', '/api/admin/ai-caption', {
      image_id: editingImageId, gallery_id: currentGallery.id, hint,
    });
    if (data?.caption) document.getElementById('photoAltText').value = data.caption;
  } catch (err) { toast(err.message, true); }
  finally { btn.textContent = 'AI Generate'; btn.disabled = false; }
});

// ─── SETTINGS ─────────────────────────────────────────────────
document.getElementById('saveApiUrlBtn').addEventListener('click', () => {
  const newUrl = document.getElementById('apiUrlInput').value.trim();
  if (newUrl && !isValidApiUrl(newUrl)) {
    toast('Invalid URL — must start with https:// (or http://localhost for dev)', true);
    return;
  }
  API_URL = newUrl;
  localStorage.setItem('gallery_api_url', API_URL);
  toast('Saved');
});
document.getElementById('toggleThemeBtn').addEventListener('click', () => {
  document.body.classList.toggle('light');
});

// ─── IMAGE UTILITIES ──────────────────────────────────────────
function resizeImage(file, maxLongEdge, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const w = img.naturalWidth, h = img.naturalHeight;
      const scale = Math.max(w, h) > maxLongEdge ? maxLongEdge / Math.max(w, h) : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      // Try WebP; fall back to JPEG (not PNG) if browser doesn't support WebP encoding
      canvas.toBlob((blob) => {
        if (blob?.type === 'image/webp') { resolve(blob); return; }
        canvas.toBlob((jpegBlob) => {
          if (!jpegBlob) { reject(new Error('Canvas toBlob returned null')); return; }
          resolve(jpegBlob);
        }, 'image/jpeg', quality);
      }, 'image/webp', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to load image')); };
    img.src = url;
  });
}

function getImageDimensions(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url); resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
    img.src = url;
  });
}

// ─── DOM HELPERS ──────────────────────────────────────────────
function el(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

let toastTimer;
function toast(msg, isError = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast' + (isError ? ' error' : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}
