/* ────────────────────────────────────────────────────────────
   Lightbox — full-screen image viewer
   Supports: keyboard (left/right/escape), swipe, click
   ──────────────────────────────────────────────────────────── */

const Lightbox = (() => {
  let images = [];
  let current = 0;
  let touchStartX = 0;

  const el = {
    box:   () => document.getElementById('lightbox'),
    img:   () => document.getElementById('lbImage'),
    alt:   () => document.getElementById('lbAlt'),
    count: () => document.getElementById('lbCount'),
    close: () => document.getElementById('lbClose'),
    prev:  () => document.getElementById('lbPrev'),
    next:  () => document.getElementById('lbNext'),
  };

  function open(imageList, index = 0) {
    images = imageList;
    current = index;
    show();
    el.box().classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    el.box().classList.remove('open');
    document.body.style.overflow = '';
  }

  function show() {
    const img = images[current];
    const lbImg = el.img();
    lbImg.classList.remove('loaded');
    lbImg.src = img.src;
    lbImg.alt = img.alt || '';
    lbImg.draggable = false;
    lbImg.onload = () => lbImg.classList.add('loaded');

    el.alt().textContent = img.alt || '';
    el.count().textContent = `${current + 1} / ${images.length}`;
  }

  function prev() {
    current = (current - 1 + images.length) % images.length;
    show();
  }

  function next() {
    current = (current + 1) % images.length;
    show();
  }

  // Bind events once DOM is ready
  function init() {
    el.close().addEventListener('click', close);
    el.prev().addEventListener('click', prev);
    el.next().addEventListener('click', next);

    // Click outside image to close
    el.box().addEventListener('click', (e) => {
      if (e.target === el.box()) close();
    });

    // Keyboard
    document.addEventListener('keydown', (e) => {
      if (!el.box().classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    });

    // Touch swipe
    el.box().addEventListener('touchstart', (e) => {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    el.box().addEventListener('touchend', (e) => {
      const diff = e.changedTouches[0].screenX - touchStartX;
      if (Math.abs(diff) > 50) {
        diff > 0 ? prev() : next();
      }
    }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', init);

  return { open, close };
})();
