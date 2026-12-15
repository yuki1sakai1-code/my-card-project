/**
 * Yu-ki Studio — site behaviour (theme switch, mobile menu, blog filter).
 * Content works without JavaScript; this only adds convenience.
 */
(function () {
  'use strict';

  /* Theme: light by default, dark on request; remembered in localStorage */
  var KEY = 'yuki-studio-theme';
  var tabs = document.querySelectorAll('[data-set-theme]');
  function applyTheme(theme) {
    var t = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(KEY, t); } catch (e) { /* ignore */ }
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-set-theme') === t;
      tab.classList.toggle('active', on);
      tab.setAttribute('aria-selected', String(on));
    });
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () { applyTheme(tab.getAttribute('data-set-theme')); });
  });

  /* Mobile menu */
  var btn = document.getElementById('mobileMenuBtn');
  var links = document.getElementById('navLinks');
  if (btn && links) {
    btn.addEventListener('click', function () {
      btn.setAttribute('aria-expanded', String(links.classList.toggle('open')));
    });
  }

  /* Blog category filter (blog index only) */
  var filters = document.querySelectorAll('.filter-btn');
  var cards = document.querySelectorAll('[data-cat]');
  filters.forEach(function (f) {
    f.addEventListener('click', function () {
      var want = f.getAttribute('data-filter');
      filters.forEach(function (x) { x.classList.toggle('active', x === f); });
      cards.forEach(function (c) { c.style.display = want === 'all' || c.getAttribute('data-cat') === want ? '' : 'none'; });
    });
  });
})();

/* Card catalog: filter, search, sort */
(function () {
  var grid = document.getElementById('tcgGrid');
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.tcg-card'));
  var status = document.getElementById('cardCountStatus');
  var empty = document.getElementById('emptyState');
  var input = document.getElementById('cardSearchInput');
  var sortSel = document.getElementById('cardSortSelect');
  var typeBtns = document.querySelectorAll('[data-type-filter]');
  var attrBtns = document.querySelectorAll('[data-attr-filter]');
  var setBtns = document.querySelectorAll('[data-set-filter]');
  var state = { type: 'all', set: 'all', attr: 'all', q: '', sort: 'featured' };
  var W = { UR: 3, SR: 2, R: 1, '': 0 };
  var num = function (el, k, d) { var v = el.getAttribute('data-' + k); return v === '' || v == null ? d : Number(v); };
  var cmp = {
    featured: function (a, b) { return num(a, 'order', 0) - num(b, 'order', 0); },
    rarity: function (a, b) { return (W[b.getAttribute('data-rarity')] - W[a.getAttribute('data-rarity')]) || (num(b, 'atk', 0) - num(a, 'atk', 0)) || cmp.featured(a, b); },
    atk: function (a, b) { return (num(b, 'atk', -1) - num(a, 'atk', -1)) || (num(b, 'def', 0) - num(a, 'def', 0)) || cmp.featured(a, b); },
    def: function (a, b) { return (num(b, 'def', -1) - num(a, 'def', -1)) || (num(b, 'atk', 0) - num(a, 'atk', 0)) || cmp.featured(a, b); },
    cost: function (a, b) { return (num(a, 'cost', 99) - num(b, 'cost', 99)) || (num(b, 'atk', 0) - num(a, 'atk', 0)) || cmp.featured(a, b); }
  };
  function mark(btns, attr, val) {
    btns.forEach(function (b) {
      var on = b.getAttribute(attr) === val;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function render() {
    var q = state.q.trim().toLowerCase(), shown = 0;
    cards.slice().sort(cmp[state.sort]).forEach(function (c) { grid.appendChild(c); });
    cards.forEach(function (c) {
      var ok = (state.type === 'all' || c.getAttribute('data-type') === state.type) &&
        (state.set === 'all' || c.getAttribute('data-set') === state.set) &&
        (state.attr === 'all' || c.getAttribute('data-attr') === state.attr) &&
        (!q || c.getAttribute('data-search').indexOf(q) >= 0);
      c.hidden = !ok;
      if (ok) shown++;
    });
    if (status) status.textContent = status.getAttribute('data-tpl').replace('{t}', status.getAttribute('data-total')).replace('{n}', shown);
    if (empty) empty.style.display = shown === 0 ? 'block' : 'none';
  }
  typeBtns.forEach(function (b) { b.addEventListener('click', function () { state.type = b.getAttribute('data-type-filter'); mark(typeBtns, 'data-type-filter', state.type); render(); }); });
  setBtns.forEach(function (b) { b.addEventListener('click', function () { state.set = b.getAttribute('data-set-filter'); mark(setBtns, 'data-set-filter', state.set); render(); }); });
  attrBtns.forEach(function (b) { b.addEventListener('click', function () { state.attr = b.getAttribute('data-attr-filter'); mark(attrBtns, 'data-attr-filter', state.attr); render(); }); });
  if (input) input.addEventListener('input', function () { state.q = input.value; render(); });
  if (sortSel) sortSel.addEventListener('change', function () { state.sort = sortSel.value; render(); });
})();

/* Deck recipes: copy the deck list to the clipboard */
(function () {
  document.querySelectorAll('[data-copy-deck]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy-deck');
      function done() {
        btn.textContent = btn.getAttribute('data-copied');
        setTimeout(function () { btn.textContent = btn.getAttribute('data-label'); }, 1800);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done);
      else done();
    });
  });
})();
