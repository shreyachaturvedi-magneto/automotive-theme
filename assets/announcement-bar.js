const instances = new Map();

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefersReducedMotion = () => motionQuery.matches;

const getTransitionTimeoutMs = (el) => {
  const raw = getComputedStyle(el).transitionDuration;
  const maxSeconds = raw
    .split(',')
    .map((part) => parseFloat(part) || 0)
    .reduce((max, val) => Math.max(max, val), 0);
  return Math.ceil(maxSeconds * 1000) + 50;
};

const setItemLinkFocusable = (item, focusable) => {
  const link = item.querySelector('a');
  if (!link) return;
  if (focusable) {
    link.removeAttribute('tabindex');
  } else {
    link.setAttribute('tabindex', '-1');
  }
};

const initAnnouncementBar = (bar) => {
  if (!bar) return;

  const existing = instances.get(bar);
  if (existing) existing.destroy();

  const items = Array.from(bar.querySelectorAll('[data-announcement-item]'));
  const viewport = bar.querySelector('[data-announcement-viewport]');
  const prevBtn = bar.querySelector('[data-announcement-prev]');
  const nextBtn = bar.querySelector('[data-announcement-next]');

  if (items.length <= 1 || !viewport) return;

  const autoplayEnabled = bar.dataset.autoplay === 'true';
  const speedSeconds = Math.max(3, Math.min(10, Number(bar.dataset.speed) || 5));
  const controller = new AbortController();
  const { signal } = controller;

  let currentIndex = Math.max(
    0,
    items.findIndex((item) => item.classList.contains('is-active'))
  );
  let timerId = null;
  let exitTimerId = null;
  let exitingItem = null;
  let isHovered = false;
  let hasFocus = false;
  let isBlockSelected = false;

  const syncAriaLive = () => {
    const activeAutoplay = autoplayEnabled && !prefersReducedMotion();
    viewport.setAttribute('aria-live', activeAutoplay ? 'off' : 'polite');
  };

  const stopTimer = () => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  };

  const cleanupExiting = () => {
    if (exitTimerId !== null) {
      clearTimeout(exitTimerId);
      exitTimerId = null;
    }
    if (exitingItem) {
      exitingItem.classList.remove('is-exiting', 'is-entering');
      exitingItem.hidden = true;
      exitingItem.setAttribute('aria-hidden', 'true');
      setItemLinkFocusable(exitingItem, false);
      exitingItem = null;
    }
  };

  const goTo = (nextIndex, { instant = false } = {}) => {
    const targetIndex = ((nextIndex % items.length) + items.length) % items.length;
    if (targetIndex === currentIndex) return;

    cleanupExiting();

    const oldItem = items[currentIndex];
    const newItem = items[targetIndex];
    currentIndex = targetIndex;

    newItem.classList.remove('is-exiting');
    newItem.hidden = false;
    newItem.setAttribute('aria-hidden', 'false');
    setItemLinkFocusable(newItem, true);

    if (instant || prefersReducedMotion()) {
      oldItem.classList.remove('is-active', 'is-entering', 'is-exiting');
      oldItem.hidden = true;
      oldItem.setAttribute('aria-hidden', 'true');
      setItemLinkFocusable(oldItem, false);
      newItem.classList.remove('is-entering');
      newItem.classList.add('is-active');
      return;
    }

    newItem.classList.add('is-entering');
    void newItem.offsetWidth;

    exitingItem = oldItem;

    const finishExit = () => {
      if (exitingItem !== oldItem) return;
      cleanupExiting();
    };

    oldItem.addEventListener(
      'transitionend',
      (event) => {
        if (event.target !== oldItem) return;
        finishExit();
      },
      { once: true, signal }
    );

    requestAnimationFrame(() => {
      if (!bar.isConnected) return;
      oldItem.classList.remove('is-active');
      oldItem.classList.add('is-exiting');
      oldItem.setAttribute('aria-hidden', 'true');
      setItemLinkFocusable(oldItem, false);

      newItem.classList.remove('is-entering');
      newItem.classList.add('is-active');

      exitTimerId = window.setTimeout(finishExit, getTransitionTimeoutMs(oldItem));
    });
  };

  const startTimer = () => {
    stopTimer();
    if (!autoplayEnabled || prefersReducedMotion() || isHovered || hasFocus || isBlockSelected || document.hidden) {
      return;
    }
    timerId = window.setInterval(() => {
      goTo(currentIndex + 1);
    }, speedSeconds * 1000);
  };

  if (prevBtn) {
    prevBtn.addEventListener(
      'click',
      () => {
        goTo(currentIndex - 1);
        startTimer();
      },
      { signal }
    );
  }

  if (nextBtn) {
    nextBtn.addEventListener(
      'click',
      () => {
        goTo(currentIndex + 1);
        startTimer();
      },
      { signal }
    );
  }

  bar.addEventListener(
    'mouseenter',
    () => {
      isHovered = true;
      stopTimer();
    },
    { signal }
  );

  bar.addEventListener(
    'mouseleave',
    () => {
      isHovered = false;
      startTimer();
    },
    { signal }
  );

  bar.addEventListener(
    'focusin',
    () => {
      hasFocus = true;
      stopTimer();
    },
    { signal }
  );

  bar.addEventListener(
    'focusout',
    (event) => {
      if (bar.contains(event.relatedTarget)) return;
      hasFocus = false;
      startTimer();
    },
    { signal }
  );

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        stopTimer();
      } else {
        startTimer();
      }
    },
    { signal }
  );

  motionQuery.addEventListener(
    'change',
    () => {
      syncAriaLive();
      if (prefersReducedMotion()) {
        stopTimer();
      } else {
        startTimer();
      }
    },
    { signal }
  );

  const destroy = () => {
    stopTimer();
    cleanupExiting();
    controller.abort();
    instances.delete(bar);
  };

  instances.set(bar, {
    destroy,
    selectBlock: (blockId) => {
      const idx = items.findIndex((item) => item.dataset.blockId === blockId);
      if (idx !== -1) {
        isBlockSelected = true;
        stopTimer();
        goTo(idx, { instant: true });
      }
    },
    deselectBlock: () => {
      isBlockSelected = false;
      startTimer();
    },
  });

  syncAriaLive();
  startTimer();
};

const initAll = (root = document) => {
  root.querySelectorAll('.announcement-bar').forEach(initAnnouncementBar);
};

initAll();

document.addEventListener('shopify:section:load', (event) => {
  if (!event.target) return;
  initAll(event.target);
});

document.addEventListener('shopify:section:unload', (event) => {
  if (!event.target) return;
  event.target.querySelectorAll('.announcement-bar').forEach((bar) => {
    const inst = instances.get(bar);
    if (inst) inst.destroy();
  });
});

document.addEventListener('shopify:block:select', (event) => {
  const bar = event.target?.closest('.announcement-bar');
  const inst = bar && instances.get(bar);
  if (inst && event.detail?.blockId) {
    inst.selectBlock(event.detail.blockId);
  }
});

document.addEventListener('shopify:block:deselect', (event) => {
  const bar = event.target?.closest('.announcement-bar');
  const inst = bar && instances.get(bar);
  if (inst) inst.deselectBlock();
});
