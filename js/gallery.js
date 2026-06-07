/* ────────────────────────────────────────────────────────────
   Gallery Page — masonry grid + lightbox
   Reads gallery ID from URL: gallery.html?g=alaska
   Special case: ?g=favorites shows all favorites
   ──────────────────────────────────────────────────────────── */

document.addEventListener('DOMContentLoaded', () => {
  loadGallery();
});

async function loadGallery() {
  const params = new URLSearchParams(window.location.search);
  const galleryId = params.get('g');

  if (!galleryId) {
    window.location.href = 'index.html';
    return;
  }

  let images, title, meta;

  try {
    if (galleryId === 'favorites') {
      const data = await fetchFavorites();
      images = data.images;
      title = 'Favorites';
      meta = images.length + ' photos across all galleries';
      document.title = 'Favorites \u2014 Your Name Photography';
    } else {
      const data = await fetchGallery(galleryId);
      images = data.images;
      title = data.title;
      meta = images.length + ' photo' + (images.length !== 1 ? 's' : '');
      document.title = data.title + ' \u2014 Your Name Photography';
    }
  } catch (err) {
    const titleEl = document.getElementById('galleryTitle');
    if (titleEl) titleEl.textContent = 'Gallery not found';
    console.error('Failed to load gallery:', err);
    return;
  }

  // Normalize API field name to what buildMasonryGrid expects
  images = images.map(img => ({
    ...img,
    galleryTitle: img.gallery_title || img.galleryTitle || '',
  }));

  const titleEl = document.getElementById('galleryTitle');
  const metaEl = document.getElementById('galleryMeta');
  if (titleEl) titleEl.textContent = title;
  if (metaEl) metaEl.textContent = meta;

  buildMasonryGrid(images);
}

function buildMasonryGrid(images) {
  const grid = document.getElementById('galleryGrid');
  if (!grid) return;

  images.forEach((img, index) => {
    const item = document.createElement('div');
    item.className = 'gallery-grid-item fade-in';
    item.setAttribute('role', 'listitem');

    const imgEl = document.createElement('img');
    imgEl.src = img.thumb || img.src;
    imgEl.alt = img.alt || '';
    imgEl.loading = index < 6 ? 'eager' : 'lazy';
    imgEl.draggable = false;

    const overlay = document.createElement('div');
    overlay.className = 'img-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'img-label';
    label.textContent = img.alt || '';
    if (img.galleryTitle) {
      label.textContent += ' \u2014 ' + img.galleryTitle;
    }
    overlay.appendChild(label);

    // Transparent protection overlay — intercepts right-click and drag
    const protect = document.createElement('div');
    protect.className = 'img-protect';
    protect.setAttribute('aria-hidden', 'true');
    protect.setAttribute('tabindex', '0');
    protect.setAttribute('role', 'button');
    protect.setAttribute('aria-label', (img.alt || 'Photo ' + (index + 1)) + ' — click to view');
    protectElement(protect);

    // Open lightbox (use full-res src, not thumb)
    const lightboxImages = images.map(i => ({ ...i, src: i.src }));
    function openLightbox() {
      Lightbox.open(lightboxImages, index);
    }
    protect.addEventListener('click', openLightbox);
    protect.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox();
      }
    });

    item.appendChild(imgEl);
    item.appendChild(overlay);
    item.appendChild(protect);
    grid.appendChild(item);
  });

  initFadeIn();
}

// Prevent right-click context menu and drag on a DOM element
function protectElement(el) {
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('dragstart', (e) => e.preventDefault());
}

function initFadeIn() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.05 });

  document.querySelectorAll('.fade-in:not(.visible)').forEach(el => observer.observe(el));
}
