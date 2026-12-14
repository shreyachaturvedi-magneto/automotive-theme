/**
 * Brand statement section.
 * Writes one CSS variable, --progress (0 to 1), and toggles a few classes.
 * CSS handles every visual change. Listens to scroll only while the section
 * is on screen. No libraries.
 */
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const wide = window.matchMedia('(min-width: 48rem)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const clamp = (n) => Math.min(Math.max(n, 0), 1);

class BrandStatement {
  constructor(root) {
    this.root = root;
    this.stage = root.querySelector('.brand-statement__stage');
    this.words = Array.from(root.querySelectorAll('.brand-statement__word'));
    this.glow = root.querySelector('.brand-statement__glow');
    this.video = root.querySelector('video');
    this.lastKey = '';
    this.ticking = false;
    this.destroyed = false;
    this.observer = null;
    this.handleScroll = this.handleScroll.bind(this);

    if (reduceMotion.matches) {
      this.root.classList.add('is-revealed', 'is-done');
      this.video?.pause();
      return;
    }

    this.watchVisibility();
    this.setupGlow();
  }

  watchVisibility() {
    this.observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        window.addEventListener('scroll', this.handleScroll, { passive: true });
        window.addEventListener('resize', this.handleScroll, { passive: true });
        this.handleScroll();
        this.video?.play().catch(() => {});
      } else {
        window.removeEventListener('scroll', this.handleScroll);
        window.removeEventListener('resize', this.handleScroll);
        this.video?.pause();
      }
    });
    this.observer.observe(this.root);
  }

  destroy() {
    this.destroyed = true;
    this.observer?.disconnect();
    window.removeEventListener('scroll', this.handleScroll);
    window.removeEventListener('resize', this.handleScroll);
    this.video?.pause();
  }

  handleScroll() {
    if (this.ticking) return;
    this.ticking = true;
    requestAnimationFrame(() => {
      this.ticking = false;
      if (!this.destroyed) this.update();
    });
  }

  update() {
    const rect = this.root.getBoundingClientRect();
    const viewport = window.innerHeight;
    const pinned = this.root.classList.contains('brand-statement--sticky') && wide.matches;

    // Pinned: 0 when the section reaches the top, 1 when it is about to leave.
    // Not pinned: 0 when it enters at the bottom, 1 when it leaves at the top.
    const progress = pinned
      ? clamp(-rect.top / Math.max(rect.height - viewport, 1))
      : clamp((viewport - rect.top) / (viewport + rect.height));

    this.root.style.setProperty('--progress', progress.toFixed(3));

    if (pinned) {
      this.lightWords(progress);
      this.root.classList.toggle('is-done', progress > 0.7);
    } else if (progress > 0.15) {
      this.root.classList.add('is-revealed', 'is-done');
    }
  }

  // Headline lights up between 5% and 65% of the scroll.
  lightWords(progress) {
    const t = clamp((progress - 0.05) / 0.6);
    const index = Math.ceil(t * this.words.length) - 1;
    const key = `${index}:${t >= 1}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    this.words.forEach((word, i) => {
      word.classList.toggle('is-lit', i <= index);
      word.classList.toggle('is-current', i === index && t < 1);
    });
  }

  // Same behaviour as the hero: appears on first pointer move, trails slightly.
  setupGlow() {
    if (!this.glow || !this.stage || !finePointer.matches) return;

    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;
    let frame = 0;

    const follow = () => {
      x += (targetX - x) * 0.18;
      y += (targetY - y) * 0.18;
      this.glow.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.5 ? requestAnimationFrame(follow) : 0;
    };

    this.stage.addEventListener('pointermove', (event) => {
      const box = this.stage.getBoundingClientRect();
      targetX = event.clientX - box.left;
      targetY = event.clientY - box.top;
      if (!this.stage.classList.contains('is-glowing')) {
        x = targetX;
        y = targetY;
        this.stage.classList.add('is-glowing');
      }
      if (!frame) frame = requestAnimationFrame(follow);
    });

    this.stage.addEventListener('pointerleave', () => {
      this.stage.classList.remove('is-glowing');
    });
  }
}

function init(scope = document) {
  scope.querySelectorAll('[data-brand-statement]').forEach((el) => {
    if (!el.brandStatement) el.brandStatement = new BrandStatement(el);
  });
}

init();
document.addEventListener('shopify:section:load', (event) => init(event.target));
document.addEventListener('shopify:section:unload', (event) => {
  event.target
    ?.querySelectorAll('[data-brand-statement]')
    .forEach((el) => el.brandStatement?.destroy());
});
