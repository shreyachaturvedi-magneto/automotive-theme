(() => {
  const prefersReducedMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const getTransitionTimeoutMs = (el) => {
    const raw = getComputedStyle(el).transitionDuration;
    const maxSeconds = raw
      .split(',')
      .map((part) => parseFloat(part) || 0)
      .reduce((max, val) => Math.max(max, val), 0);
    return Math.ceil(maxSeconds * 1000) + 50;
  };

  const initHeader = (header) => {
    if (!header || header.dataset.headerInit === 'true') return;
    header.dataset.headerInit = 'true';

    const menuBtn = header.querySelector('[data-menu-open]');
    const drawer = header.querySelector('[data-menu-drawer]');
    const closeBtn = header.querySelector('[data-menu-close]');
    const searchToggle = header.querySelector('[data-search-toggle]');
    const searchPanel = header.querySelector('[data-search-panel]');
    const searchInput = header.querySelector('[data-search-input]');

    let isClosingDrawer = false;
    let drawerCloseTimer = null;
    let searchOpen = false;
    let searchCloseTimer = null;

    const clearDrawerTimer = () => {
      if (drawerCloseTimer !== null) {
        clearTimeout(drawerCloseTimer);
        drawerCloseTimer = null;
      }
    };

    const clearSearchTimer = () => {
      if (searchCloseTimer !== null) {
        clearTimeout(searchCloseTimer);
        searchCloseTimer = null;
      }
    };

    const closeSearch = ({ restoreFocus = true, instant = false } = {}) => {
      if (!searchPanel || !searchOpen) return;
      searchOpen = false;
      clearSearchTimer();
      searchPanel.classList.remove('is-open');
      if (searchToggle) searchToggle.setAttribute('aria-expanded', 'false');

      const finish = () => {
        clearSearchTimer();
        if (!searchOpen) searchPanel.hidden = true;
        if (restoreFocus && searchToggle && getComputedStyle(searchToggle).display !== 'none') {
          searchToggle.focus();
        }
      };

      if (instant || prefersReducedMotion()) {
        finish();
        return;
      }

      const onTransitionEnd = (event) => {
        if (event.target !== searchPanel || event.propertyName !== 'transform') return;
        searchPanel.removeEventListener('transitionend', onTransitionEnd);
        finish();
      };

      searchPanel.addEventListener('transitionend', onTransitionEnd);
      searchCloseTimer = window.setTimeout(() => {
        searchPanel.removeEventListener('transitionend', onTransitionEnd);
        finish();
      }, getTransitionTimeoutMs(searchPanel));
    };

    const closeDrawer = ({ restoreFocus = true, instant = false } = {}) => {
      if (!drawer || !drawer.open || isClosingDrawer) return;
      isClosingDrawer = true;
      clearDrawerTimer();
      drawer.classList.remove('is-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');

      const finish = () => {
        clearDrawerTimer();
        isClosingDrawer = false;
        if (drawer.open) drawer.close();
        if (restoreFocus && menuBtn && getComputedStyle(menuBtn).display !== 'none') {
          menuBtn.focus();
        }
      };

      if (instant || prefersReducedMotion()) {
        finish();
        return;
      }

      const onTransitionEnd = (event) => {
        if (event.target !== drawer || event.propertyName !== 'transform') return;
        drawer.removeEventListener('transitionend', onTransitionEnd);
        finish();
      };

      drawer.addEventListener('transitionend', onTransitionEnd);
      drawerCloseTimer = window.setTimeout(() => {
        drawer.removeEventListener('transitionend', onTransitionEnd);
        finish();
      }, getTransitionTimeoutMs(drawer));
    };

    const openDrawer = () => {
      if (!drawer || drawer.open) return;
      if (searchOpen) closeSearch({ restoreFocus: false, instant: true });
      clearDrawerTimer();
      isClosingDrawer = false;
      drawer.showModal();
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');

      if (closeBtn) {
        closeBtn.focus();
      } else {
        drawer.focus();
      }

      if (prefersReducedMotion()) {
        drawer.classList.add('is-open');
        return;
      }

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (drawer.open && !isClosingDrawer) drawer.classList.add('is-open');
        });
      });
    };

    const openSearch = () => {
      if (!searchPanel || searchOpen) return;
      if (drawer && drawer.open) closeDrawer({ restoreFocus: false, instant: true });
      clearSearchTimer();
      searchOpen = true;
      searchPanel.hidden = false;
      if (searchToggle) searchToggle.setAttribute('aria-expanded', 'true');

      if (searchInput) searchInput.focus();

      if (prefersReducedMotion()) {
        searchPanel.classList.add('is-open');
        return;
      }

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (searchOpen) searchPanel.classList.add('is-open');
        });
      });
    };

    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', openDrawer);
    }

    if (closeBtn && drawer) {
      closeBtn.addEventListener('click', () => closeDrawer());
    }

    if (drawer) {
      drawer.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeDrawer();
      });

      drawer.addEventListener('click', (event) => {
        if (event.target === drawer) {
          closeDrawer();
          return;
        }
        if (event.target.closest('a[href]')) {
          closeDrawer({ restoreFocus: false, instant: true });
        }
      });

      drawer.addEventListener('close', () => {
        clearDrawerTimer();
        isClosingDrawer = false;
        drawer.classList.remove('is-open');
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
      });
    }

    if (searchToggle && searchPanel) {
      searchToggle.addEventListener('click', () => {
        if (searchOpen) {
          closeSearch();
        } else {
          openSearch();
        }
      });
    }

    const controller = new AbortController();
    const { signal } = controller;

    document.addEventListener(
      'keydown',
      (event) => {
        if (!header.isConnected) {
          controller.abort();
          return;
        }
        if (event.key === 'Escape' && searchOpen) {
          event.preventDefault();
          closeSearch();
        }
      },
      { signal }
    );

    document.addEventListener(
      'click',
      (event) => {
        if (!header.isConnected) {
          controller.abort();
          return;
        }
        if (!searchOpen || !searchPanel) return;
        if (searchPanel.contains(event.target)) return;
        if (searchToggle && searchToggle.contains(event.target)) return;
        closeSearch({ restoreFocus: false });
      },
      { signal }
    );

    window.addEventListener(
      'resize',
      () => {
        if (!header.isConnected) {
          controller.abort();
          return;
        }
        if (menuBtn && getComputedStyle(menuBtn).display === 'none') {
          if (drawer && drawer.open) closeDrawer({ restoreFocus: false, instant: true });
          if (searchOpen) closeSearch({ restoreFocus: false, instant: true });
        }
      },
      { signal }
    );

    header.classList.add('site-header--ready');
  };

  document.querySelectorAll('.site-header').forEach(initHeader);

  document.addEventListener('shopify:section:load', (event) => {
    const target = event.target;
    if (!target) return;
    if (target.matches('.site-header')) {
      initHeader(target);
    } else {
      target.querySelectorAll('.site-header').forEach(initHeader);
    }
  });
})();
