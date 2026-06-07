/* ────────────────────────────────────────────────────────────
   Homepage — hero slideshow + category browse cards
   ──────────────────────────────────────────────────────────── */

const SITE_CONFIG = {
  heroInterval: 4000,
};

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const [favsData, galData] = await Promise.all([
      fetchFavorites(),
      fetchGalleries(),
    ]);
    buildHero(favsData.images);
    buildCategoryCards(galData.galleries);
    initFadeIn();
  } catch (err) {
    console.error('Failed to load gallery data:', err);
  }
});

// ─── HERO SLIDESHOW ──────────────────────────────────────────
function buildHero(favorites) {
  const hero = document.getElementById('hero');
  const dotsContainer = document.getElementById('heroDots');
  const captionText = document.getElementById('heroCaption');
  const captionGallery = document.getElementById('heroCaptionGallery');
  const scrollIndicator = hero ? hero.querySelector('.scroll-indicator') : null;

  if (!favorites || favorites.length === 0) return;

  // Shuffle using Fisher-Yates (uniform distribution)
  const pool = favorites.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const slides = pool.slice(0, 8);

  // Create slide elements
  slides.forEach((img, i) => {
    const slide = document.createElement('div');
    slide.className = 'hero-slide' + (i === 0 ? ' active' : '');
    slide.setAttribute('role', 'tabpanel');
    slide.setAttribute('aria-label', img.alt || ('Slide ' + (i + 1)));
    slide.style.backgroundImage = 'url(' + img.src + ')';

    const imgEl = document.createElement('img');
    imgEl.src = img.src;
    imgEl.alt = img.alt || '';
    imgEl.loading = i === 0 ? 'eager' : 'lazy';
    imgEl.fetchPriority = i === 0 ? 'high' : 'auto';
    imgEl.draggable = false;
    slide.appendChild(imgEl);

    // Insert before the top gradient
    hero.insertBefore(slide, hero.querySelector('.hero-top-gradient'));

    // Dot
    const dot = document.createElement('button');
    dot.className = 'hero-dot' + (i === 0 ? ' active' : '');
    dot.setAttribute('aria-label', 'Go to slide ' + (i + 1));
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
    dot.addEventListener('click', () => goToSlide(i));
    dotsContainer.appendChild(dot);
  });

  // Caption for first slide
  if (captionText) captionText.textContent = slides[0].alt;
  if (captionGallery) captionGallery.textContent = slides[0].gallery_title || '';

  let currentSlide = 0;
  let interval;

  function goToSlide(n) {
    const allSlides = hero.querySelectorAll('.hero-slide');
    const allDots = dotsContainer.querySelectorAll('.hero-dot');
    allSlides[currentSlide].classList.remove('active');
    allDots[currentSlide].classList.remove('active');
    allDots[currentSlide].setAttribute('aria-selected', 'false');
    currentSlide = n;
    allSlides[currentSlide].classList.add('active');
    allDots[currentSlide].classList.add('active');
    allDots[currentSlide].setAttribute('aria-selected', 'true');
    if (captionText) captionText.textContent = slides[currentSlide].alt;
    if (captionGallery) captionGallery.textContent = slides[currentSlide].gallery_title || '';
  }

  function advance() {
    goToSlide((currentSlide + 1) % slides.length);
  }

  // Respect prefers-reduced-motion
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReduced) {
    interval = setInterval(advance, SITE_CONFIG.heroInterval);
  }

  // Click to advance
  hero.addEventListener('click', (e) => {
    if (e.target.closest('.hero-dot, .scroll-indicator')) return;
    clearInterval(interval);
    advance();
    if (!prefersReduced) {
      interval = setInterval(advance, SITE_CONFIG.heroInterval);
    }
  });

  // Pause on hover
  hero.addEventListener('mouseenter', () => clearInterval(interval));
  hero.addEventListener('mouseleave', () => {
    if (!prefersReduced) {
      interval = setInterval(advance, SITE_CONFIG.heroInterval);
    }
  });

  // Fade scroll indicator after first scroll
  if (scrollIndicator) {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 50) scrollIndicator.style.opacity = '0';
    }, { passive: true });
  }
}

// ─── CATEGORY CARDS ──────────────────────────────────────────
function buildCategoryCards(galleries) {
  const containers = {
    landscape:  document.getElementById('landscapeCards'),
    underwater: document.getElementById('underwaterCards'),
    theme:      document.getElementById('themeCards'),
    themes:     document.getElementById('themeCards'),
  };

  for (const gallery of galleries) {
    const container = containers[gallery.category?.toLowerCase()];
    if (!container) continue;

    const card = document.createElement('a');
    card.className = 'category-card fade-in';
    card.href = 'gallery.html?g=' + gallery.id;

    const img = document.createElement('img');
    img.src = gallery.cover_thumb_url;
    img.alt = gallery.title;
    img.loading = 'lazy';
    img.draggable = false;

    const label = document.createElement('div');
    label.className = 'card-label';

    const titleEl = document.createElement('div');
    titleEl.className = 'card-title';
    titleEl.textContent = gallery.title;

    const countEl = document.createElement('div');
    countEl.className = 'card-count';
    const count = gallery.image_count || 0;
    countEl.textContent = count + ' photo' + (count !== 1 ? 's' : '');

    label.appendChild(titleEl);
    label.appendChild(countEl);
    card.appendChild(img);
    card.appendChild(label);
    container.appendChild(card);
  }
}

// ─── FADE IN ON SCROLL ───────────────────────────────────────
function initFadeIn() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));

  // Also observe dynamically added elements after a tick
  setTimeout(() => {
    document.querySelectorAll('.fade-in:not(.visible)').forEach(el => observer.observe(el));
  }, 100);
}
