/* ────────────────────────────────────────────────────────────
   Shared Navigation — theme toggle, header scroll, mobile menu
   Loaded on all pages.
   ──────────────────────────────────────────────────────────── */

(function () {

  // ─── THEME ──────────────────────────────────────────────────
  const STORAGE_KEY = 'jc-theme';

  function getPreferredTheme() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return stored;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_KEY, theme);
  }

  // Apply theme immediately (before paint) to avoid flash
  applyTheme(getPreferredTheme());

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('themeToggle');
    if (toggle) {
      toggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        applyTheme(current === 'light' ? 'dark' : 'light');
      });
    }

    // ─── HEADER SCROLL ────────────────────────────────────────
    const header = document.getElementById('siteHeader');
    if (header) {
      const heroEl = document.getElementById('hero');

      if (heroEl) {
        // On pages with a hero, use IntersectionObserver
        const observer = new IntersectionObserver(
          ([entry]) => {
            header.classList.toggle('scrolled', !entry.isIntersecting);
          },
          { threshold: 0.1 }
        );
        observer.observe(heroEl);
      } else {
        // On pages without a hero, always show scrolled style
        header.classList.add('scrolled');
      }
    }

    // ─── MOBILE HAMBURGER ──────────────────────────────────────
    const hamburger = document.getElementById('hamburger');
    const mobileMenu = document.getElementById('mobileMenu');

    if (hamburger && mobileMenu) {
      function openMenu() {
        hamburger.classList.add('open');
        hamburger.setAttribute('aria-expanded', 'true');
        mobileMenu.classList.add('open');
        document.body.style.overflow = 'hidden';
        // Move focus to first link
        const firstLink = mobileMenu.querySelector('a');
        if (firstLink) firstLink.focus();
      }

      function closeMenu() {
        hamburger.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
        mobileMenu.classList.remove('open');
        document.body.style.overflow = '';
        hamburger.focus();
      }

      function toggleMenu() {
        if (hamburger.classList.contains('open')) {
          closeMenu();
        } else {
          openMenu();
        }
      }

      hamburger.addEventListener('click', toggleMenu);

      // Close on link click
      mobileMenu.querySelectorAll('a').forEach(a => {
        a.addEventListener('click', closeMenu);
      });

      // Close on Escape
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && hamburger.classList.contains('open')) {
          closeMenu();
        }
      });
    }

    // ─── IMAGE PROTECTION ─────────────────────────────────────
    // Global: disable right-click context menu and drag on all images
    document.addEventListener('contextmenu', (e) => {
      if (e.target.tagName === 'IMG') e.preventDefault();
    });
    document.addEventListener('dragstart', (e) => {
      if (e.target.tagName === 'IMG') e.preventDefault();
    });
    // Disable long-press save on iOS (touchstart/end on images)
    document.addEventListener('touchstart', (e) => {
      if (e.target.tagName === 'IMG') e.preventDefault();
    }, { passive: false });

    // ─── ACTIVE NAV LINK ──────────────────────────────────────
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.site-nav a, .mobile-menu a').forEach(a => {
      const href = a.getAttribute('href');
      if (href && href.includes(currentPage) && !href.includes('?')) {
        a.classList.add('active');
      }
    });
  });

})();
