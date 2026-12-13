/**
 * Yu-ki Studio — site behaviour (theme switch, mobile menu, blog filter).
 * Content works without JavaScript; this only adds convenience.
 */
(function () {
  'use strict';

  /* Theme: dark / light, remembered in localStorage */
  var KEY = 'yuki-studio-theme';
  var tabs = document.querySelectorAll('[data-set-theme]');
  function applyTheme(theme) {
    var t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem(KEY, t); } catch (e) { /* ignore */ }
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-set-theme') === t;
      tab.classList.toggle('active', on);
      tab.setAttribute('aria-selected', String(on));
    });
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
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
