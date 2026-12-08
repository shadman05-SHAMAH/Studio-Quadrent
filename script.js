(() => {
  const year = document.querySelector('#year');
  if (year) year.textContent = new Date().getFullYear();

  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#primary-nav');
  if (menuButton && nav) {
    menuButton.addEventListener('click', () => {
      const open = menuButton.getAttribute('aria-expanded') === 'true';
      menuButton.setAttribute('aria-expanded', String(!open));
      menuButton.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
      nav.classList.toggle('is-open', !open);
    });
    nav.addEventListener('click', event => {
      if (event.target.closest('a')) {
        nav.classList.remove('is-open');
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.setAttribute('aria-label', 'Open menu');
      }
    });
  }

  const practice = document.querySelector('.intro');
  if (practice) {
    const reducedMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotionPreference.matches || !('IntersectionObserver' in window)) {
      practice.classList.add('is-visible');
    } else {
      practice.classList.add('has-reveal');
      const practiceObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          practice.classList.add('is-visible');
          practiceObserver.disconnect();
        }
      }, { threshold: 0.2 });
      practiceObserver.observe(practice);
    }
  }

  const work = document.querySelector('[data-photo-trail]');
  const layer = work?.querySelector('.trail-layer');
  const staticGallery = work?.querySelector('.reduced-gallery');
  if (!work || !layer || !staticGallery) return;

  const photoIds = [
    '1600607687939-ce8a6c25118c', '1600210492486-724fe5c67fb0',
    '1600566753086-00f18fb6b3ea', '1600585154340-be6161a56a0c',
    '1600607687920-4e2a09cf159d', '1613977257363-707ba9348227',
    '1600566753190-17f0baa2a6c3', '1613490493576-7fde63acd811',
    '1600607687644-c7171b42498f', '1618220179428-22790b461013',
    '1600607688969-a5bfcd646154', '1616486338812-3dadae4b4ace',
    '1600566752355-35792bedcfea', '1616486029423-aaa4789e8c9a'
  ];
  const photoUrl = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=400&q=74`;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Preload the 14 compressed trail photographs before pointer movement begins.
  const warmCache = photoIds.map(id => {
    const image = new Image();
    image.decoding = 'async';
    image.src = photoUrl(id);
    return image;
  });

  // Each trail image is created once and reused from this fixed pool.
  const pool = Array.from({ length: 12 }, (_, index) => {
    const image = document.createElement('img');
    image.className = 'trail-photo';
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    image.src = photoUrl(photoIds[index]);
    layer.append(image);
    return { image, busy: false, exitTimer: 0, removeTimer: 0 };
  });

  if (reducedMotion.matches) {
    photoIds.slice(0, 12).forEach((id, index) => {
      const image = document.createElement('img');
      image.src = photoUrl(id);
      image.alt = `Architectural and interior study ${String(index + 1).padStart(2, '0')}`;
      image.loading = index < 4 ? 'eager' : 'lazy';
      image.decoding = 'async';
      staticGallery.append(image);
    });
  }

  let poolIndex = 0;
  let photoIndex = pool.length;
  let lastPoint = null;
  let lastPlaced = null;
  let sequence = 0;
  let touchActive = false;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const release = (slot, fadeTime) => {
    if (!slot.busy) return;
    slot.image.style.setProperty('--fade-time', `${fadeTime}ms`);
    slot.image.classList.remove('is-active');
    slot.image.classList.add('is-leaving');
    slot.removeTimer = window.setTimeout(() => {
      slot.image.classList.remove('is-leaving');
      slot.image.style.removeProperty('--fade-time');
      slot.busy = false;
    }, fadeTime + 30);
  };

  const placePhoto = (event, speed = 0) => {
    if (reducedMotion.matches) return;
    const rect = work.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const slot = pool[poolIndex];
    poolIndex = (poolIndex + 1) % pool.length;

    window.clearTimeout(slot.exitTimer);
    window.clearTimeout(slot.removeTimer);
    slot.busy = true;
    slot.image.classList.remove('is-leaving', 'is-active');
    slot.image.style.setProperty('--trail-x', `${x}px`);
    slot.image.style.setProperty('--trail-y', `${y}px`);
    slot.image.style.setProperty('--trail-tilt', `${(Math.random() * 12 - 6).toFixed(1)}deg`);
    slot.image.style.zIndex = String(++sequence);
    slot.image.src = photoUrl(photoIds[photoIndex % photoIds.length]);
    photoIndex += 1;
    // Restart the entry transition on the same pooled node.
    void slot.image.offsetWidth;
    slot.image.classList.add('is-active');

    const holdTime = clamp(800 - speed * 130, 400, 800);
    const fadeTime = clamp(600 - speed * 90, 260, 600);
    slot.exitTimer = window.setTimeout(() => release(slot, fadeTime), holdTime);
    lastPlaced = { x: event.clientX, y: event.clientY };
  };

  work.addEventListener('pointermove', event => {
    if (reducedMotion.matches) return;
    if (event.pointerType === 'touch' && !touchActive) return;
    const now = performance.now();
    const point = { x: event.clientX, y: event.clientY, time: now };
    if (!lastPoint) {
      lastPoint = point;
      return;
    }
    const dx = point.x - lastPoint.x;
    const dy = point.y - lastPoint.y;
    const distance = Math.hypot(dx, dy);
    const elapsed = Math.max(1, point.time - lastPoint.time);
    const speed = distance / elapsed;
    lastPoint = point;
    if (distance < 2) return;

    const triggerDistance = clamp(102 - speed * 24, 56, 102);
    if (!lastPlaced || Math.hypot(point.x - lastPlaced.x, point.y - lastPlaced.y) >= triggerDistance) {
      placePhoto(event, speed);
    }
  }, { passive: true });

  work.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {
      touchActive = true;
      lastPoint = { x: event.clientX, y: event.clientY, time: performance.now() };
      lastPlaced = { x: event.clientX, y: event.clientY };
    }
  }, { passive: true });
  const endTouch = () => { touchActive = false; lastPoint = null; lastPlaced = null; };
  work.addEventListener('pointerup', endTouch, { passive: true });
  work.addEventListener('pointercancel', endTouch, { passive: true });
  work.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') { lastPoint = null; lastPlaced = null; }
  }, { passive: true });

  reducedMotion.addEventListener?.('change', event => {
    if (event.matches && !staticGallery.childElementCount) {
      photoIds.slice(0, 12).forEach((id, index) => {
        const image = document.createElement('img');
        image.src = photoUrl(id);
        image.alt = `Architectural and interior study ${String(index + 1).padStart(2, '0')}`;
        image.loading = 'lazy';
        image.decoding = 'async';
        staticGallery.append(image);
      });
    }
  });

  // Keep the preload references alive through the initial paint.
  window.setTimeout(() => { void warmCache.length; }, 1800);
})();
