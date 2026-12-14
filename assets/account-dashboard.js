/* Account dashboard: order status filter chips. Element-scoped, no leaks. */
(function () {
  function init(root) {
    if (root.dataset.accountOrdersInit) return;
    root.dataset.accountOrdersInit = 'true';

    var filters = root.querySelectorAll('[data-filter]');
    var rows = root.querySelectorAll('tbody tr[data-status]');
    var empty = root.querySelector('[data-orders-empty]');

    function apply(key) {
      var visible = 0;
      rows.forEach(function (row) {
        var show = key === 'all' || row.dataset.status === key;
        row.hidden = !show;
        if (show) visible += 1;
      });
      if (empty) empty.hidden = visible !== 0;
    }

    filters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        filters.forEach(function (other) {
          other.setAttribute('aria-pressed', other === btn ? 'true' : 'false');
        });
        apply(btn.dataset.filter || 'all');
      });
    });
  }

  function scan() {
    document.querySelectorAll('[data-account-orders]').forEach(init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scan);
  } else {
    scan();
  }

  document.addEventListener('shopify:section:load', function (event) {
    var root = event.target.querySelector('[data-account-orders]');
    if (root) init(root);
  });
})();
