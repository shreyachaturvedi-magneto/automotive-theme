const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

class TestimonialsCarousel {
  constructor(root) {
    this.root = root;
    this.track = root.querySelector('[data-t-track]');
    this.dotsBox = root.querySelector('[data-t-dots]');
    this.cards = [...this.track.children];
    if (!this.cards.length) return;

    const dotLabel = root.dataset.tDotLabel || '';
    this.dotsBox.innerHTML = this.cards
      .map(
        (_, i) =>
          `<button type="button" class="testimonials__dot" data-t-dot="${i}" aria-label="${dotLabel.replace('{i}', i + 1)}"></button>`
      )
      .join('');

    this.btnPrev = root.querySelector('[data-t-prev]');
    this.btnNext = root.querySelector('[data-t-next]');
    this.raf = 0;

    this.onScroll = () => {
      if (this.raf) return;
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.update();
      });
    };
    this.step = (dir) => this.scrollToCard(this.currentIndex() + dir);

    this.track.addEventListener('scroll', this.onScroll, { passive: true });
    addEventListener('resize', this.onScroll, { passive: true });
    this.btnPrev.addEventListener('click', () => this.step(-1));
    this.btnNext.addEventListener('click', () => this.step(1));
    this.dotsBox.addEventListener('click', (e) => {
      const dot = e.target.closest('[data-t-dot]');
      if (dot) this.scrollToCard(+dot.dataset.tDot);
    });

    if (this.track.scrollWidth <= this.track.clientWidth + 1) {
      root.classList.add('is-static');
    }
    this.update();
  }

  pitch() {
    const card = this.cards[0];
    const gap = parseFloat(getComputedStyle(this.track).columnGap) || 0;
    return card.offsetWidth + gap;
  }

  currentIndex() {
    const max = this.cards.length - 1;
    return Math.min(
      max,
      Math.max(0, Math.round(this.track.scrollLeft / this.pitch()))
    );
  }

  scrollToCard(i) {
    const n = this.cards.length;
    const target = ((i % n) + n) % n;
    this.track.scrollTo({
      left: target * this.pitch(),
      behavior: reduceMotion.matches ? 'auto' : 'smooth',
    });
  }

  update() {
    const current = this.currentIndex();
    this.dotsBox
      .querySelectorAll('[data-t-dot]')
      .forEach((dot, i) => {
        if (i === current) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
  }

  destroy() {
    this.track.removeEventListener('scroll', this.onScroll);
    removeEventListener('resize', this.onScroll);
    this.root.classList.remove('is-static');
  }
}

function init(root = document) {
  root.querySelectorAll('[data-t-carousel]').forEach((el) => {
    if (!el.tCarousel) el.tCarousel = new TestimonialsCarousel(el);
  });
}

init();
document.addEventListener('shopify:section:load', (e) => {
  if (e.target) init(e.target);
});
document.addEventListener('shopify:section:unload', (e) => {
  e.target?.querySelectorAll('[data-t-carousel]').forEach((el) =>
    el.tCarousel?.destroy()
  );
});
