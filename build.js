#!/usr/bin/env node
/**
 * Yu-ki Studio — static site generator (dependency-free, Node 18+)
 *
 *   node build.js            -> generates ./dist  (this folder is what you upload)
 *
 * Content you edit:
 *   content/blog/<slug>/ja.md , en.md        blog posts (Markdown + front matter)
 *   content/manga/<slug>/series.json + images  manga series
 *   site.config.json                           public URL, contact link, etc.
 *   assets/                                    css / js / images (copied as-is)
 *
 * Env (optional, mainly for testing): CONTENT_DIR, OUT_DIR
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const CONTENT = path.resolve(process.env.CONTENT_DIR || path.join(ROOT, 'content'));
const OUT = path.resolve(process.env.OUT_DIR || path.join(ROOT, 'dist'));
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const BASE = cfg.baseUrl.replace(/\/+$/, '');
const BUILD_DATE = new Date().toISOString().slice(0, 10);
const YEAR = BUILD_DATE.slice(0, 4);
const VER = Date.now().toString(36);
const LANGS = ['ja', 'en'];
const OTHER = { ja: 'en', en: 'ja' };

/* ------------------------------------------------------------------ helpers */
const prefix = (l) => (l === 'ja' ? '' : '/en');
const href = (l, p) => prefix(l) + p;
const abs = (l, p) => BASE + href(l, p);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const pick = (o, l) => (o && typeof o === 'object' ? o[l] || o[OTHER[l]] || '' : o || '');

function write(rel, data) {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, data);
}
function copyDir(src, dst, skip = () => false) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, skip); else fs.copyFileSync(s, d);
  }
}

/* ----------------------------------------------------------------- markdown */
function inline(s) {
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, a, u) => `<img src="${u}" alt="${a}" loading="lazy">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) =>
    `<a href="${u}"${/^https?:/.test(u) ? ' rel="noopener" target="_blank"' : ''}>${t}</a>`);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}
function markdown(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (!ln.trim()) { i++; continue; }
    if (/^```/.test(ln)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue;
    }
    let m;
    if ((m = ln.match(/^(#{2,4})\s+(.*)$/))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); i++; continue; }
    if (/^---+\s*$/.test(ln)) { out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(ln)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote><p>${inline(buf.join(' '))}</p></blockquote>`); continue;
    }
    if (/^(!\[[^\]]*\]\([^)\s]+\)\s*)+$/.test(ln)) {
      const figs = [...ln.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)].map((m) =>
        '<figure><img src="' + m[2] + '" alt="' + esc(m[1]) + '" loading="lazy"><figcaption>' + esc(m[1]) + '</figcaption></figure>');
      out.push('<div class="img-row">' + figs.join('') + '</div>'); i++; continue;
    }
    if (/^\|.*\|\s*$/.test(ln) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(lines[i]); i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push('<div class="table-wrap"><table><thead><tr>' + head.map((c) => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
      continue;
    }
    if (/^[-*]\s+/.test(ln)) {
      const buf = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) buf.push(`<li>${inline(lines[i++].replace(/^[-*]\s+/, ''))}</li>`);
      out.push(`<ul>${buf.join('')}</ul>`); continue;
    }
    if (/^\d+\.\s+/.test(ln)) {
      const buf = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) buf.push(`<li>${inline(lines[i++].replace(/^\d+\.\s+/, ''))}</li>`);
      out.push(`<ol>${buf.join('')}</ol>`); continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,4}\s|[-*]\s|\d+\.\s|>|```|\||---+\s*$)/.test(lines[i])) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}
function frontMatter(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const l of m[1].split('\n')) {
    const k = l.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (k) meta[k[1]] = k[2].replace(/^["']|["']$/g, '').trim();
  }
  return { meta, body: m[2] };
}

/* ------------------------------------------------------------------ content */
const warn = [];
function loadPosts() {
  const dir = path.join(CONTENT, 'blog');
  const posts = [];
  if (!fs.existsSync(dir)) return posts;
  for (const slug of fs.readdirSync(dir)) {
    const sd = path.join(dir, slug);
    if (!fs.statSync(sd).isDirectory() || slug.startsWith('_')) continue;
    for (const lang of LANGS) {
      const f = path.join(sd, lang + '.md');
      if (!fs.existsSync(f)) continue;
      const { meta, body } = frontMatter(fs.readFileSync(f, 'utf8'));
      if (meta.draft === 'true') continue;
      for (const req of ['title', 'description', 'date']) if (!meta[req]) warn.push(`${slug}/${lang}.md: "${req}" がありません`);
      posts.push({
        slug, lang, dir: sd, title: meta.title || slug, description: meta.description || '',
        date: meta.date || BUILD_DATE, updated: meta.updated || meta.date || BUILD_DATE,
        category: meta.category || 'studio', image: meta.image || '', html: markdown(body),
      });
    }
  }
  return posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug < b.slug ? -1 : 1));
}
function loadManga() {
  const dir = path.join(CONTENT, 'manga');
  const list = [];
  if (!fs.existsSync(dir)) return list;
  for (const slug of fs.readdirSync(dir)) {
    const sd = path.join(dir, slug);
    const f = path.join(sd, 'series.json');
    if (slug.startsWith('_') || !fs.existsSync(f)) continue;
    list.push({ slug, dir: sd, ...JSON.parse(fs.readFileSync(f, 'utf8')) });
  }
  return list;
}
const POSTS = loadPosts();
const SHOW_MANGA = cfg.showManga === true; // site.config.json: set "showManga": true to bring the manga section back
const MANGA = SHOW_MANGA ? loadManga() : [];
const postsOf = (l) => POSTS.filter((p) => p.lang === l);

/* --------------------------------------------------------------------- text */
const T = {
  ja: {
    locale: 'ja_JP', skip: '本文へスキップ', menu: 'MENU',
    nav: { games: 'Games', manga: 'Manga', blog: 'Blog', about: 'About' },
    navLabel: 'メインナビゲーション', themeLabel: '背景カラー切替', langLabel: '言語切替',
    dark: '☾ <span class="lbl">黒</span>', light: '☀ <span class="lbl">白</span>',
    home: 'ホーム', readPost: '記事を読む', readSeries: '作品ページへ',
    cat: { studio: 'スタジオ', game: 'ゲーム開発', manga: '漫画制作' }, all: 'すべて',
    siteTitle: 'Yu-ki Studio｜オリジナルカードゲーム・漫画・制作ブログ',
    siteDesc: 'Yu-ki Studio（ユーキスタジオ）公式サイト。オリジナル戦略カードゲーム『Dragon and Wizards: Arcana』、オリジナル漫画、制作ブログを日本語・英語で発信する個人クリエイティブスタジオ。企業コラボ受付中。',
    footerNote: 'ゲーム・漫画・ブログを日本から世界へ。', privacy: 'プライバシーポリシー', rss: 'RSS',
    breadcrumbHome: 'ホーム', updated: '更新',
  },
  en: {
    locale: 'en_US', skip: 'Skip to content', menu: 'MENU',
    nav: { games: 'Games', manga: 'Manga', blog: 'Blog', about: 'About' },
    navLabel: 'Main navigation', themeLabel: 'Color theme', langLabel: 'Language',
    dark: '☾ <span class="lbl">Dark</span>', light: '☀ <span class="lbl">Light</span>',
    home: 'Home', readPost: 'Read post', readSeries: 'View series',
    cat: { studio: 'Studio', game: 'Game Dev', manga: 'Manga' }, all: 'All',
    siteTitle: 'Yu-ki Studio | Original Card Game, Manga & Dev Blog from Japan',
    siteDesc: 'Yu-ki Studio is an independent studio from Japan making an original strategy card game, original manga and a dev blog, in English and Japanese. Open to collaborations.',
    footerNote: 'Games, manga and stories from Japan to the world.', privacy: 'Privacy Policy', rss: 'RSS',
    breadcrumbHome: 'Home', updated: 'Updated',
  },
};

T.ja.nav.cards = 'Cards'; T.en.nav.cards = 'Cards';
T.ja.nav.decks = 'Decks'; T.en.nav.decks = 'Decks';
T.ja.nav.support = 'Support'; T.en.nav.support = 'Support';
T.ja.nav.collab = 'Collab'; T.en.nav.collab = 'Collab';
if (!SHOW_MANGA) {
  Object.assign(T.ja, {
    siteTitle: 'Yu-ki Studio｜オリジナルカードゲーム・制作ブログ',
    siteDesc: 'Yu-ki Studio（ユーキスタジオ）公式サイト。オリジナル戦略カードゲーム『Dragon and Wizards: Arcana』と制作ブログを日本語・英語で発信する個人クリエイティブスタジオ。企業コラボ受付中。',
    footerNote: 'ゲームと制作の記録を日本から世界へ。',
  });
  Object.assign(T.en, {
    siteTitle: 'Yu-ki Studio | Original Card Game & Dev Blog from Japan',
    siteDesc: 'Yu-ki Studio is an independent studio from Japan making an original strategy card game and a dev blog, in English and Japanese. Open to collaborations.',
    footerNote: 'Games and the making of them, from Japan to the world.',
  });
}
const mg = (on, off) => (SHOW_MANGA ? on : off);

/* ------------------------------------------------------------------- layout */
const REGISTRY = []; // for sitemap

/**
 * page(): wraps main HTML with head/header/footer and writes it.
 * route : path without language prefix, e.g. '/blog/'
 * alts  : languages in which this page exists (default both)
 */
function page({ lang, route, title, desc, main, graph = [], type = 'website', image, alts = LANGS, current = '', lastmod = BUILD_DATE, extraHead = '' }) {
  const t = T[lang];
  const canonical = abs(lang, route);
  const full = route === '/' ? title : `${title} | Yu-ki Studio`;
  const ogImg = BASE + (image || '/assets/images/og-default.png');
  const hasBoth = alts.length === 2;
  const hreflang = hasBoth
    ? LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${abs(l, route)}">`).join('\n  ') +
      `\n  <link rel="alternate" hreflang="x-default" href="${abs('en', route)}">`
    : '';
  const other = OTHER[lang];
  const switchHref = alts.includes(other) ? href(other, route) : href(other, '/');
  const navItem = (k, p) => `<li><a href="${href(lang, p)}"${current === k ? ' aria-current="page"' : ''}>${t.nav[k]}</a></li>`;

  REGISTRY.push({ lang, route, lastmod, alts });

  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(full)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="author" content="${esc(cfg.author)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#f8fafc">
  <link rel="canonical" href="${canonical}">
  ${hreflang}
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="${esc(cfg.siteName)}">
  <meta property="og:title" content="${esc(full)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ogImg}">
  <meta property="og:locale" content="${t.locale}">
  ${hasBoth ? `<meta property="og:locale:alternate" content="${T[other].locale}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(full)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${ogImg}">
  <link rel="alternate" type="application/rss+xml" title="Yu-ki Studio (${lang})" href="${href(lang, '/feed.xml')}">
  <link rel="icon" type="image/svg+xml" href="/assets/images/logo/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Noto+Sans+JP:wght@400;500;700&family=Shippori+Mincho:wght@500;700&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Zen+Antique&text=%E9%BE%8D%E9%AD%94%E7%A7%98%E6%9C%AD%E7%81%AB%E9%87%91%E6%9C%A8%E5%9C%9F%E6%B0%B4%E5%85%89%E9%97%87%E5%B9%BB&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/style.css?v=${VER}">
  <script>(function(){var d=document.documentElement;d.setAttribute('data-theme','light');try{if(localStorage.getItem('yuki-studio-theme')==='dark')d.setAttribute('data-theme','dark');}catch(e){}})();</script>
  ${graph.length ? ld({ '@context': 'https://schema.org', '@graph': graph }) : ''}
  ${extraHead}
</head>
<body>
  <div class="ambient-glow" aria-hidden="true"></div>
  <a class="skip-link" href="#main">${t.skip}</a>
  <header class="site-header">
    <div class="container header-inner">
      <a href="${href(lang, '/')}" class="brand-logo" aria-label="Yu-ki Studio ${t.home}">
        <img src="/assets/images/logo/yuki-sto-logo-dark.svg" alt="Yu-ki Studio" class="brand-logo-svg brand-logo-dark" width="356" height="72">
        <img src="/assets/images/logo/yuki-sto-logo-light.svg" alt="Yu-ki Studio" class="brand-logo-svg brand-logo-light" width="356" height="72">
        <img src="/assets/images/logo/favicon.svg" alt="Yu-ki Studio" class="brand-emblem" width="40" height="40">
      </a>
      <nav class="main-nav" aria-label="${t.navLabel}">
        <button class="mobile-menu-btn" id="mobileMenuBtn" aria-expanded="false" aria-controls="navLinks">${t.menu}</button>
        <ul class="nav-links" id="navLinks">
          ${navItem('games', '/games/')}${navItem('cards', '/cards/')}${navItem('decks', '/decks/')}${navItem('support', '/support/')}${SHOW_MANGA ? navItem('manga', '/manga/') : ''}${navItem('blog', '/blog/')}${navItem('about', '/about/')}
        ${FORM_ON ? `<li class="nav-contact-li"><a href="${href(lang, '/contact/')}"${current === 'contact' ? ' aria-current="page"' : ''}>${lang === 'ja' ? 'お問い合わせ' : 'Contact'}</a></li>` : ''}
        </ul>
        <div class="header-controls">
          <div class="theme-switch" role="tablist" aria-label="${t.themeLabel}">
            <button type="button" class="theme-tab active" data-set-theme="dark" role="tab" aria-selected="true" aria-label="${lang === 'ja' ? '黒背景' : 'Dark'}">${t.dark}</button>
            <button type="button" class="theme-tab" data-set-theme="light" role="tab" aria-selected="false" aria-label="${lang === 'ja' ? '白背景' : 'Light'}">${t.light}</button>
          </div>
          <div class="lang-switch" aria-label="${t.langLabel}">
            ${LANGS.map((l) => l === lang
              ? `<a href="${canonical.replace(BASE, '')}" class="active" lang="${l}" hreflang="${l}" aria-current="page">${l.toUpperCase().replace('JA', 'JP')}</a>`
              : `<a href="${switchHref}" lang="${l}" hreflang="${l}">${l.toUpperCase().replace('JA', 'JP')}</a>`).join('')}
          </div>
          ${FORM_ON ? `<a class="nav-contact" href="${href(lang, '/contact/')}">${lang === 'ja' ? 'お問い合わせ' : 'Contact'}</a>` : ''}
        </div>
      </nav>
    </div>
  </header>
  <main id="main">
${main}
  </main>
  ${ctaBand(lang, current)}
  <footer class="site-footer">
    <div class="container footer-inner">
      <div>© ${YEAR} Yu-ki Studio — <strong>${esc(cfg.author)}</strong><br><span class="footer-note">${t.footerNote}</span></div>
      <div class="footer-links">
        <a href="${href(lang, '/games/')}">${t.nav.games}</a>
        <a href="${href(lang, '/cards/')}">${t.nav.cards}</a>
        <a href="${href(lang, '/decks/')}">${t.nav.decks}</a>
        <a href="${href(lang, '/support/')}">${t.nav.support}</a>
        ${SUPPORT_LINKS.map(([k, label]) => `<a href="${esc(SUPPORT[k])}" target="_blank" rel="noopener noreferrer me">${label}</a>`).join('\n        ')}
        <a href="${href(lang, '/collab/')}">${t.nav.collab}</a>
        ${SHOW_MANGA ? `<a href="${href(lang, '/manga/')}">${t.nav.manga}</a>` : ''}
        <a href="${href(lang, '/blog/')}">${t.nav.blog}</a>
        ${lang === 'ja' ? `<a href="${href(lang, '/tools/draw-probability/')}">確率計算ツール</a>` : ''}
        <a href="${href(lang, '/about/')}">${t.nav.about}</a>
        ${FORM_ON ? `<a href="${href(lang, '/contact/')}">${lang === 'ja' ? 'お問い合わせ' : 'Contact'}</a>` : ''}
        <a href="${href(lang, '/privacy/')}">${t.privacy}</a>
        <a href="${href(lang, '/feed.xml')}">${t.rss}</a>
      </div>
    </div>
  </footer>
  <script src="/assets/js/main.js?v=${VER}"></script>
</body>
</html>
`;
  write(path.join(href(lang, route), 'index.html').replace(/^[\\/]/, ''), html);
}

const crumbs = (lang, items) => {
  // items: [[label, route|null], ...] (home is prepended)
  const all = [[T[lang].breadcrumbHome, '/'], ...items];
  const nav = `<nav class="breadcrumb" aria-label="Breadcrumb"><ol>${all.map(([l, r], i) =>
    r && i < all.length - 1 ? `<li><a href="${href(lang, r)}">${esc(l)}</a></li>` : `<li aria-current="page">${esc(l)}</li>`).join('')}</ol></nav>`;
  const json = {
    '@type': 'BreadcrumbList',
    itemListElement: all.map(([l, r], i) => ({ '@type': 'ListItem', position: i + 1, name: l, ...(r ? { item: abs(lang, r) } : {}) })),
  };
  return { nav, json };
};
// Links and supporter names live in content/support.json. Empty link = the button shows "coming soon" (no fake URLs).
const SUPPORT = JSON.parse(fs.readFileSync(path.join(CONTENT, 'support.json'), 'utf8'));
// Contact form: only active when a Turnstile site key is configured (site.config.json "turnstileSiteKey" or env TURNSTILE_SITEKEY).
const TURNSTILE_KEY = process.env.TURNSTILE_SITEKEY || cfg.turnstileSiteKey || '';
const FORM_ON = !!TURNSTILE_KEY;
/** href (+ target/rel for external) of the "contact" buttons: internal form when enabled, otherwise the old external page */
const contactAttrs = (lang) => FORM_ON ? `href="${href(lang, '/contact/')}"` : `href="${cfg.contactUrl}" target="_blank" rel="noopener"`;
const SUPPORT_LINKS = [['ofuse', 'OFUSE'], ['kofi', 'Ko-fi']].filter(([k]) => SUPPORT[k]); // only the pages that are set up
const ORG = { '@type': 'Organization', '@id': BASE + '/#organization', name: cfg.siteName, url: BASE + '/',
  logo: BASE + '/assets/images/logo/favicon.svg', founder: { '@type': 'Person', name: cfg.author },
  ...(SUPPORT_LINKS.length ? { sameAs: SUPPORT_LINKS.map(([k]) => SUPPORT[k]) } : {}) };

/* ------------------------------------------------------------ shared blocks */
const postCard = (lang, p) => `<article class="content-card" data-cat="${esc(p.category)}">
  <div class="card-body">
    <div class="card-meta"><span class="blog-cat">${esc(T[lang].cat[p.category] || p.category)}</span><span>・</span><time datetime="${p.date}">${p.date.replace(/-/g, '.')}</time></div>
    <h3><a class="card-title-link" href="${href(lang, `/blog/${p.slug}/`)}">${esc(p.title)}</a></h3>
    <p>${esc(p.description)}</p>
    <span class="blog-read-btn">${T[lang].readPost}</span>
  </div>
</article>`;

const COMING = {
  ja: { badge: '準備中', title: '最初の作品を準備しています', body: 'オリジナル漫画は準備ができ次第、ここで公開します。更新はRSSやブログでお知らせします。' },
  en: { badge: 'Coming soon', title: 'The first series is in the works', body: 'Original manga will be published here as soon as it is ready. Updates will be announced on the blog and via RSS.' },
};
const comingCard = (lang) => `<article class="content-card coming-soon">
  <div class="manga-thumb m-1"><span class="manga-ep-badge">${COMING[lang].badge}</span><div class="manga-panel-art">Manga<br><small>${lang === 'ja' ? '漫画' : 'Original Comics'}</small></div></div>
  <div class="card-body"><h3>${COMING[lang].title}</h3><p>${COMING[lang].body}</p></div>
</article>`;

const seriesCard = (lang, s) => `<article class="content-card">
  <div class="manga-thumb m-1">${s.cover ? `<img src="${href(lang, `/manga/${s.slug}/${s.cover}`)}" alt="${esc(pick(s.title, lang))}" loading="lazy">` : `<div class="manga-panel-art">${esc(pick(s.title, lang))}</div>`}
  <span class="manga-ep-badge">${esc(pick(s.genre, lang) || 'Manga')}</span></div>
  <div class="card-body">
    <h3><a class="card-title-link" href="${href(lang, `/manga/${s.slug}/`)}">${esc(pick(s.title, lang))}</a></h3>
    <p>${esc(pick(s.description, lang))}</p>
    <span class="card-action-btn">${T[lang].readSeries}</span>
  </div>
</article>`;

const mangaCards = (lang) => (MANGA.length ? MANGA.map((s) => seriesCard(lang, s)).join('\n') : comingCard(lang));

function sectionHead(eyebrowCls, eyebrow, title, desc, more = '') {
  return `<div class="section-header"><div><span class="section-eyebrow ${eyebrowCls}">${eyebrow}</span><h2 class="section-title">${title}</h2></div>${desc ? `<p class="section-desc">${desc}</p>` : ''}${more}</div>`;
}

/* ---------------------------------------------------------------- the game */
const GAME = {
  ja: {
    name: 'Dragon and Wizards: Arcana',
    tagline: '属性の相性と、地形・天候が戦局を動かす戦略カードバトル。',
    pills: ['Yu-ki Studio TCG 第1弾', 'ブラウザ体験版 公開中', 'スマホ・PCアプリ版 開発中'],
    summary: '五行（火・水・木・金・土）と三極（光・闇・幻）、あわせて8つの属性相性が勝敗を直接決める戦略カードバトル。手札の読み合いと、フィールドカードで書き換わる地形・天候が見どころです。',
    features: [
      '属性の相性が、バトル数やブロック値より先に勝敗を決めるルール',
      'フィールドカードで地形と天候が変わり、得意なモンスターはコストが軽くなる',
      '初めてでも遊べる通常ルールと、場に複数のモンスターを並べるアドバンスルール（開発中）',
      'Webブラウザですぐ遊べる体験版。スマホ・PC向けアプリ版を開発中',
    ],
    play: '体験版をプレイ（Web）', more: 'ゲームの詳細を見る',
  },
  en: {
    name: 'Dragon and Wizards: Arcana',
    tagline: 'A strategy card battler where eight attributes, terrain and weather shape every fight.',
    pills: ['Yu-ki Studio TCG Vol. 1', 'Browser demo available', 'Mobile & PC app in development'],
    summary: 'A strategy card battle where eight attributes — the Five Elements (Fire, Water, Wood, Metal, Earth) and the Three Poles (Light, Dark, Illusion) — decide fights directly. Hand-reading and field cards that rewrite terrain and weather are the heart of it.',
    features: [
      'Attribute matchups decide a battle before attack and block numbers do',
      'Field cards change terrain and weather; monsters suited to them cost less',
      'A beginner-friendly Normal rule and an Advanced rule (in development) with several monsters on the field',
      'A demo you can play instantly in your browser, with mobile and PC apps in development',
    ],
    play: 'Play the demo (Web)', more: 'Game details',
  },
};
/* Cards shown on the site: downsized + watermarked copies made by tools/make-card-previews.js
   (the full-resolution art in game/images is never published here). [file, ja name, en name] */
const CARDS = [
  ['monster-griffon', 'グリフォン', 'Griffon'],
  ['monster-red-dragon', 'レッドドラゴン', 'Red Dragon'],
  ['monster-archangel', '祈りの大天使', 'Archangel of Prayer'],
  ['monster-wizard', '星読みの大魔導師', 'Grand Stargazer'],
  ['monster-king', '威厳の老王', 'Majestic Old King'],
  ['monster-swift-swordswoman', '疾風の女剣士', 'Gale Swordswoman'],
  ['monster-black-cat', '黒猫', 'Black Cat'],
  ['monster-stone-golem', 'ストーンゴーレム', 'Stone Golem'],
  ['monster-hydra', 'ヒュドラ', 'Hydra'],
  ['monster-unicorn', '荒ぶるユニコーン', 'Raging Unicorn'],
  ['item-thunder-strike', '雷撃', 'Thunder Strike'],
  ['item-rune-sword', '古代のルーン大剣', 'Ancient Rune Greatsword'],
];
const cardName = (lang, c) => (lang === 'ja' ? c[1] : c[2]);
const cardImg = (lang, c, eager) => `<img src="/assets/images/cards/${c[0]}.jpg" alt="${esc(cardName(lang, c))}" width="420" height="591" loading="${eager ? 'eager' : 'lazy'}" draggable="false">`;
const holo = (lang, eager = false, keys = ['monster-griffon', 'monster-red-dragon', 'monster-archangel']) => {
  const pick3 = keys.map((k) => CARDS.find((c) => c[0] === k));
  return `<div class="card-fan">${pick3.map((c) => cardImg(lang, c, eager)).join('')}</div>`;
};
// Attribute seal drawn over the card's top-right corner (as in the game UI); only the 8 attributes get one.
const ATTR_SEAL = { fire: '火', water: '水', wood: '木', metal: '金', earth: '土', light: '光', dark: '闇', phantom: '幻' };
const attrSeal = (c) => { const card = CARDLIST_ALL.find((x) => x.img === c[0] + '.jpg'); const k = card && ATTR_SEAL[card.attr]; return k ? `<span class="attr-seal attr-seal-${card.attr}" aria-hidden="true">${k}</span>` : ''; };
const galleryHtml = (lang) => `<div class="card-grid">${CARDS.map((c) => `<figure><div class="card-art">${cardImg(lang, c)}${attrSeal(c)}</div><figcaption>${esc(cardName(lang, c))}</figcaption></figure>`).join('')}</div>
<p class="gallery-note">${lang === 'ja' ? '※公式サイトの画像は、縮小・透かし入りの公開用です。' : 'Images on this site are reduced-size, watermarked previews.'}</p>`;

const ATTR = {
  ja: { fire: '火', metal: '金', wood: '木', earth: '土', water: '水', light: '光', dark: '闇', illusion: '幻' },
  en: { fire: 'Fire', metal: 'Metal', wood: 'Wood', earth: 'Earth', water: 'Water', light: 'Light', dark: 'Dark', illusion: 'Illusion' },
};
const chain = (lang, keys) => `<div class="chain" role="img" aria-label="${keys.map((k) => ATTR[lang][k]).join(' → ')}">${keys
  .map((k) => `<span class="attr attr-${k}">${ATTR[lang][k]}</span>`).join('<span class="arrow" aria-hidden="true">→</span>')}</div>`;

/* ------------------------------------------------------- attribute affinity explainer */
const ATTR_LIGHT = { fire: '#fca5a5', metal: '#cbd5e1', wood: '#86efac', earth: '#f0c674', water: '#93c5fd', light: '#fde68a', dark: '#c4b5fd', illusion: '#f9a8d4' };
const ATTR_COLOR = { fire: '#dc2626', metal: '#64748b', wood: '#16a34a', earth: '#a16207', water: '#2563eb', light: '#ca8a04', dark: '#6d28d9', illusion: '#db2777' };
// Game-styled icons (dark disc, gold rim, coloured inner ring) used instead of emoji.
const GAME_ICON_STAR = 'M0 -22C2 -8 8 -2 22 0C8 2 2 8 0 22C-2 8 -8 2 -22 0C-8 -2 -2 -8 0 -22Z';
const GAME_ICON_SWORD = (fg, bg, over) => { const sep = over ? ' stroke="' + bg + '" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round"' : ''; return '<path d="M-3.4 3L-3.4 -14L0 -21L3.4 -14L3.4 3Z" fill="' + fg + '"' + sep + '/><rect x="-7.5" y="2.6" width="15" height="3.6" rx="1.6" fill="' + fg + '"' + sep + '/><rect x="-2.2" y="6" width="4.4" height="6.4" rx="1" fill="' + fg + '"' + sep + '/><circle cy="14.8" r="2.7" fill="' + fg + '"' + sep + '/>'; };
const GAME_ICONS = {
  win:  { c: '#16a34a', l: '#86efac', g: (fg, bg) => '<g transform="scale(1.32) translate(0 -1)"><g transform="rotate(42) translate(0 5)">' + GAME_ICON_SWORD(fg, bg, false) + '</g><g transform="rotate(-42) translate(0 5)">' + GAME_ICON_SWORD(fg, bg, true) + '</g></g>' },
  lose: { c: '#dc2626', l: '#fca5a5', g: (fg, bg) => '<path d="M0 -22L17 -15L17 2C17 13 9 19 0 23C-9 19 -17 13 -17 2L-17 -15Z" fill="' + fg + '"/><path d="M3 -20L-3 -6L5 0L-2 13L-1 22" fill="none" stroke="' + bg + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>' },
  even: { c: '#64748b', l: '#cbd5e1', g: (fg) => { const t = 'stroke="' + fg + '" stroke-linecap="round" stroke-linejoin="round" fill="none"'; return '<path d="M0 -14L0 17" ' + t + ' stroke-width="3"/><path d="M-9 19L9 19" ' + t + ' stroke-width="3.4"/><path d="M-19 -10L19 -10" ' + t + ' stroke-width="3"/><circle cx="0" cy="-13" r="3" fill="' + fg + '"/><path d="M-19 -10L-24 3M-19 -10L-14 3" ' + t + ' stroke-width="1.8"/><path d="M19 -10L14 3M19 -10L24 3" ' + t + ' stroke-width="1.8"/><path d="M-25 3Q-19 12 -13 3Z" fill="' + fg + '"/><path d="M13 3Q19 12 25 3Z" fill="' + fg + '"/>'; } },
  card: { c: '#ca8a04', l: '#fde68a', g: (fg, bg) => '<g transform="translate(-2 -2) scale(.95)"><path d="M0 -19C-13 -19 -22 -10 -22 0C-22 11 -14 19 -4 19C2 19 3 15 1 12C-1 9 2 6 6 6L12 6C18 6 22 2 22 -3C22 -12 12 -19 0 -19Z" fill="' + fg + '"/><circle cx="-11" cy="-4" r="3.2" fill="' + bg + '"/><circle cx="-4" cy="-11.5" r="3.2" fill="' + bg + '"/><circle cx="6" cy="-11" r="3.2" fill="' + bg + '"/><circle cx="14" cy="-3.5" r="3.2" fill="' + bg + '"/><circle cx="-8" cy="8" r="3.6" fill="' + bg + '"/></g><path d="M9 22L19 9" stroke="' + fg + '" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M18.5 10.5L22 6C24 4 22 1 19 3L15.5 8Z" fill="' + fg + '"/>' },
  app:  { c: '#2563eb', l: '#93c5fd', g: (fg, bg) => '<rect x="-11" y="-21" width="22" height="42" rx="4.5" fill="' + fg + '"/><rect x="-7.5" y="-16" width="15" height="29" rx="1.5" fill="' + bg + '"/><circle cx="0" cy="17.2" r="1.5" fill="' + bg + '"/><rect x="-4.6" y="-12" width="9.2" height="13" rx="1.6" fill="' + fg + '"/><rect x="-3" y="-10.4" width="6" height="6.2" rx=".8" fill="' + bg + '"/><path transform="translate(0 7.5) scale(.2)" d="' + GAME_ICON_STAR + '" fill="' + fg + '"/>' },
  site: { c: '#0d9488', l: '#5eead4', g: (fg) => { const t = 'stroke="' + fg + '" stroke-linecap="round" fill="none"'; return '<circle r="17" ' + t + ' stroke-width="3"/><ellipse rx="7" ry="17" ' + t + ' stroke-width="2.4"/><path d="M-17 0L17 0M-15 -8L15 -8M-15 8L15 8" ' + t + ' stroke-width="2.4"/>'; } },
};
const gameIcon = (kind, size = 40) => { const k = GAME_ICONS[kind], bg = '#1b1830'; return '<svg class="game-icon" width="' + size + '" height="' + size + '" viewBox="-32 -32 64 64" aria-hidden="true" focusable="false"><circle r="30" fill="' + bg + '"/><circle r="29" fill="none" stroke="#d4a94a" stroke-width="2.5"/><circle r="24.5" fill="none" stroke="' + k.c + '" stroke-width="2"/><g transform="scale(.85)">' + k.g(k.l, bg) + '</g></svg>'; };
// A ring of attributes with arrows pointing at the attribute each one is strong against.
function cycleSvg(lang, keys, size, rad, nodeR) {
  const cx = size / 2, cy = size / 2, n = keys.length, id = 'ah' + keys[0];
  const pt = (i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + rad * Math.cos(a), cy + rad * Math.sin(a)]; };
  const arrows = keys.map((k, i) => {
    const [x1, y1] = pt(i), [x2, y2] = pt((i + 1) % n);
    const d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, pad = nodeR + 5;
    return `<line x1="${(x1 + ux * pad).toFixed(1)}" y1="${(y1 + uy * pad).toFixed(1)}" x2="${(x2 - ux * (pad + 3)).toFixed(1)}" y2="${(y2 - uy * (pad + 3)).toFixed(1)}" stroke="currentColor" stroke-width="2.4" marker-end="url(#${id})"/>`;
  }).join('');
  const nodes = keys.map((k, i) => {
    const [x, y] = pt(i);
    const px = x.toFixed(1), py = y.toFixed(1), ja = lang === 'ja', fs = ja ? Math.round(nodeR * 1.13) : 11;
    return `<g><circle cx="${px}" cy="${py}" r="${nodeR}" fill="#1b1830"/><circle cx="${px}" cy="${py}" r="${(nodeR - 1).toFixed(1)}" fill="none" stroke="#d4a94a" stroke-width="${(nodeR * 0.083).toFixed(1)}"/><circle cx="${px}" cy="${py}" r="${(nodeR * 0.817).toFixed(1)}" fill="none" stroke="${ATTR_COLOR[k]}" stroke-width="${(nodeR * 0.067).toFixed(1)}"/><text x="${px}" y="${(y + fs * (ja ? 0.353 : 0.36)).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="${ja ? 700 : 800}" fill="${ATTR_LIGHT[k]}"${ja ? ` style="font-family:'Zen Antique','Shippori Mincho','Noto Serif JP','Hiragino Mincho ProN',serif"` : ''}>${ATTR[lang][k]}</text></g>`;
  }).join('');
  const label = keys.map((k) => ATTR[lang][k]).join(' → ') + ' → ' + ATTR[lang][keys[0]];
  return `<svg class="cycle-svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}"><defs><marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>${arrows}${nodes}</svg>`;
}
function affinityBox(lang, compact = false) {
  const L = lang === 'ja';
  const group = (title, sub, keys, size, rad, r) => `<div class="affinity-card">
    <h3>${title}</h3><p class="affinity-sub">${sub}</p>
    ${cycleSvg(lang, keys, size, rad, r)}
    <p class="affinity-seq">${keys.map((k) => ATTR[lang][k]).join(' → ')} → ${ATTR[lang][keys[0]]}</p></div>`;
  const result = (cls, icon, title, text) => `<div class="affinity-result ${cls}"><span aria-hidden="true">${icon}</span><div><strong>${title}</strong><p>${text}</p></div></div>`;
  return `<div class="affinity-wrap${compact ? ' compact' : ''}">
  <div class="affinity-cards">
    ${group(L ? '五行の相剋' : 'Five Elements', L ? '火・金・木・土・水の5属性' : 'Fire, Metal, Wood, Earth, Water', ['fire', 'metal', 'wood', 'earth', 'water'], 260, 88, 24)}
    ${group(L ? '三極の相剋' : 'Three Poles', L ? '光・闇・幻の3属性' : 'Light, Dark, Illusion', ['light', 'dark', 'illusion'], 260, 82, 26)}
  </div>
  <p class="affinity-rule">${L ? '矢印の先の属性に強い、という意味です。<strong>五行のグループと三極のグループのあいだには相性がありません。</strong>' : 'An arrow points at the attribute that attribute is strong against. <strong>There is no matchup between the two groups.</strong>'}</p>
  <div class="affinity-results">
    ${result('win', gameIcon('win'), L ? '属性で勝っているとき' : 'When you win the matchup', L ? '相手のブロック値は0として扱われ、そのまま突破できます。' : "The blocker's block value counts as 0, so you break straight through.")}
    ${result('lose', gameIcon('lose'), L ? '属性で負けているとき' : 'When you lose the matchup', L ? 'ブロックされるとダメージが通らず、攻撃したモンスターは墓地へ行きます。' : 'If you are blocked, no damage goes through and your attacker is sent to the graveyard.')}
    ${result('even', gameIcon('even'), L ? '相性がないとき' : 'When there is no matchup', L ? 'いつもどおり、バトル数とブロック値の勝負です。' : 'It comes down to battle value versus block value, as usual.')}
  </div>
  <p class="affinity-tip"><strong>${L ? '例' : 'Example'}</strong> ${L ? '火のモンスターで、金のモンスターにブロックされたとき：火は金に強いので、金のブロック値がいくつでも突破できます。反対に、水のモンスターにブロックされると、火は水に負けるので、攻撃したモンスターが倒されます。' : 'A Fire attacker blocked by a Metal monster wins the matchup, so it breaks through no matter how high the block is. Blocked by a Water monster, Fire loses the matchup and the attacker is knocked out.'}</p>
</div>`;
}

function gameMain(lang) {
  const g = GAME[lang];
  const bc = crumbs(lang, [[T[lang].nav.games, null]]);
  const L = lang === 'ja';
  return {
    bc,
    html: `<section class="page-hero hero-griffon"><div class="hero-bg" aria-hidden="true"><img src="/assets/images/hero/griffon-art.webp" alt="" width="1312" height="712" decoding="async" draggable="false"></div><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-game">Yu-ki Studio TCG — ${L ? 'ゲーム' : 'Games'}</span>
  <div class="title-block"><h1 class="page-title">${g.name}</h1><span class="title-ja" lang="ja">龍魔秘札</span></div>
  <p class="page-lead">${g.tagline}</p>
  <div class="badge-row">${g.pills.map((p, i) => `<span class="tag-pill${i === 0 ? ' highlight-cyan' : ''}">${p}</span>`).join('')}</div>
  <div class="hero-actions"><a class="btn btn-primary" href="${cfg.gameUrl}" target="_blank" rel="noopener">${g.play}</a><a class="btn btn-secondary" href="${href(lang, '/blog/arcana-8-attributes/')}">${L ? '属性ルールの解説を読む' : 'Read the attribute rules'}</a></div>
</div></section>
<section class="section"><div class="container">
  <article class="game-feature-card"><div class="game-visual">${holo(lang, false, ['monster-wizard', 'monster-king', 'monster-swift-swordswoman'])}<span class="game-visual-caption">${L ? '星読みの大魔導師 ・ 威厳の老王 ・ 疾風の女剣士' : 'Grand Stargazer · Majestic Old King · Gale Swordswoman'}</span></div>
  <div class="game-info"><h2>${L ? 'どんなゲーム？' : 'What is it?'}</h2><p>${g.summary}</p><ul class="feature-list">${g.features.map((f) => `<li>${f}</li>`).join('')}</ul></div></article>
</div></section>
<section class="section"><div class="container">
  ${sectionHead('eyebrow-game', 'Cards', L ? 'カードの一部' : 'A look at the cards', L ? 'ゲームに登場するモンスターとアイテムカードの一部です。' : 'A selection of the monster and item cards in the game.', `<a class="pillar-link" href="${href(lang, '/cards/')}">${L ? `全${CARDLIST.length}枚の図鑑を見る →` : `All ${CARDLIST.length} cards →`}</a>`)}
  ${galleryHtml(lang)}
</div></section>
<section class="section" id="affinity"><div class="container">
  ${sectionHead('eyebrow-game', 'Attributes', L ? '8属性の相性' : 'The 8 attributes', L ? '属性の相性は、バトル数やブロック値よりも先に勝敗を決めます。' : 'The attribute matchup decides a battle before battle value or block value does.')}
  ${affinityBox(lang)}
  <p style="margin-top:18px">${L ? '詳しくは<a class="pillar-link" href="' + href(lang, '/blog/arcana-8-attributes/') + '">解説記事 →</a>' : 'More in the <a class="pillar-link" href="' + href(lang, '/blog/arcana-8-attributes/') + '">full explanation →</a>'}</p>
</div></section>
<section class="section"><div class="container prose-wide">
  <h2 class="section-title">${L ? '1ターンの流れ' : 'How a turn works'}</h2>
  <ol class="steps">
    <li><strong>${L ? 'ドロー' : 'Draw'}</strong> — ${L ? 'ターン開始時に手札を補充します。' : 'Refill your hand at the start of your turn.'}</li>
    <li><strong>${L ? 'メインフェイズ' : 'Main phase'}</strong> — ${L ? 'バトル・フィールド・アイテムのコマンドから行動します。' : 'Choose battle, field or item commands.'}</li>
    <li><strong>${L ? 'ターンエンド' : 'End turn'}</strong> — ${L ? '手札の上限は7枚です。' : 'Your hand limit is 7 cards.'}</li>
  </ol>
  <p>${L ? '相手のHPを先に0にした側の勝ちです。バトルは、バトル数がブロック値を上回った差がそのままダメージになります。' : 'Reduce your opponent\'s HP to 0 first to win. When a battle breaks through a block, the difference between attack and block becomes damage.'}</p>
  <p class="muted">${L ? '※開発中のため、ルールや数値は今後変更される場合があります。' : 'Rules and numbers may change during development.'}</p>
</div></section>
<section class="section"><div class="container">
  <div class="collab-box"><div><h2 class="section-title" style="margin-bottom:14px">${L ? 'いますぐ遊ぶ' : 'Play now'}</h2>
  <p class="section-desc">${L ? 'ブラウザ体験版は登録不要で、スマホでもPCでも遊べます。' : 'The browser demo needs no sign-up and runs on phones and PCs.'}</p>
  <a class="btn btn-primary" style="margin-top:20px" href="${cfg.gameUrl}" target="_blank" rel="noopener">${g.play}</a></div>
  <aside class="studio-spec"><dl><div><dt>${L ? 'ジャンル' : 'Genre'}</dt><dd>${L ? '戦略カードバトル' : 'Strategy card battle'}</dd></div>
  <div><dt>${L ? 'プラットフォーム' : 'Platform'}</dt><dd>${L ? 'Webブラウザ（アプリ版は開発中）' : 'Web browser (apps in development)'}</dd></div>
  <div><dt>${L ? '開発' : 'Developer'}</dt><dd>Yu-ki Studio / ${esc(cfg.author)}</dd></div></dl></aside></div>
</div></section>`,
  };
}

/* ------------------------------------------------------------------- pages */
function buildHome(lang) {
  const t = T[lang], L = lang === 'ja', g = GAME[lang];
  const latest = postsOf(lang).slice(0, 3);
  const main = `
<section class="hero hero-griffon"><div class="container">
  <div class="hero-copy">
  <div class="hero-badge">Yu-ki Studio — ${L ? 'Yuki Sakai 個人制作' : 'by Yuki Sakai'}</div>
  <h1 class="hero-title">${L ? '世界観を創り、<br>遊びと物語を届ける。' : 'Building worlds.<br>Delivering play and stories.'}<br><span class="gradient-text">${mg('Games × Manga × Journal', 'Games × Journal')}</span></h1>
  <p class="hero-lead">${L
    ? mg('<strong>Yu-ki Studio（ユーキスタジオ）</strong>は、オリジナルカードゲーム開発・オリジナル漫画・制作ブログの3つを軸に、日本から海外まで楽しめる作品を届けるクリエイティブスタジオです。',
        '<strong>Yu-ki Studio（ユーキスタジオ）</strong>は、オリジナルカードゲームの開発と制作ブログを軸に、日本から海外まで楽しめる作品を届けるクリエイティブスタジオです。')
    : mg('<strong>Yu-ki Studio</strong> is an independent creative studio from Japan, creating an original card game, original manga and a development blog — in both English and Japanese.',
        '<strong>Yu-ki Studio</strong> is an independent creative studio from Japan, creating an original card game and a development blog — in both English and Japanese.')}</p>
  <div class="hero-actions"><a class="btn btn-primary" href="${cfg.gameUrl}" target="_blank" rel="noopener">${g.play}</a><a class="btn btn-secondary" href="${href(lang, '/collab/')}">${L ? '企業コラボ・お問い合わせ' : 'Collaborations & contact'}</a></div>
  </div>
  <div class="hero-bg" aria-hidden="true"><img src="/assets/images/hero/griffon-art.webp" alt="" width="1312" height="712" decoding="async" draggable="false"></div>
  <div class="pillars-grid${SHOW_MANGA ? '' : ' two-up'}">
    <article class="pillar-card p-game"><div><span class="pillar-tag">01 / GAMES</span><h2>${L ? 'オリジナルゲーム' : 'Original games'}</h2><p>${L ? '戦略カードバトル『Dragon and Wizards: Arcana』を開発。スマホ・PCで遊べるアプリ化を目指しています。' : 'Developing the strategy card battler "Dragon and Wizards: Arcana", aiming for mobile and PC apps.'}</p></div><a href="${href(lang, '/games/')}" class="pillar-link">${L ? 'ゲームを見る →' : 'See the game →'}</a></article>
    ${SHOW_MANGA ? `<article class="pillar-card p-manga"><div><span class="pillar-tag">02 / MANGA</span><h2>${L ? 'オリジナル漫画' : 'Original manga'}</h2><p>${L ? '個人制作の漫画を、日本語・英語で公開していきます。' : 'Self-made manga, published in Japanese and English.'}</p></div><a href="${href(lang, '/manga/')}" class="pillar-link">${L ? '漫画ページへ →' : 'Go to manga →'}</a></article>` : ''}
    <article class="pillar-card p-blog"><div><span class="pillar-tag">${SHOW_MANGA ? '03' : '02'} / BLOG</span><h2>${L ? '制作ブログ' : 'Studio blog'}</h2><p>${L ? 'ルール設計、制作の裏側、スタジオ運営のログを発信します。' : 'Rules design, behind-the-scenes development and studio notes.'}</p></div><a href="${href(lang, '/blog/')}" class="pillar-link">${L ? '記事を読む →' : 'Read the blog →'}</a></article>
  </div>
</div></section>
<section class="section" id="games"><div class="container">
  ${sectionHead('eyebrow-game', 'Pillar 01 — Games', 'GAMES', L ? '属性相性と地形・天候で戦局が動く、オリジナル戦略カードゲーム。' : 'An original strategy card game where attributes, terrain and weather shape the fight.')}
  <article class="game-feature-card"><div class="game-visual">${holo(lang, false, ['monster-wizard', 'monster-king', 'monster-swift-swordswoman'])}<span class="game-visual-caption">${L ? '星読みの大魔導師 ・ 威厳の老王 ・ 疾風の女剣士' : 'Grand Stargazer · Majestic Old King · Gale Swordswoman'}</span></div>
  <div class="game-info"><div class="badge-row">${g.pills.map((p, i) => `<span class="tag-pill${i === 0 ? ' highlight-cyan' : ''}">${p}</span>`).join('')}</div>
  <h3>${g.name}</h3><p>${g.summary}</p><ul class="feature-list">${g.features.slice(0, 3).map((f) => `<li>${f}</li>`).join('')}</ul>
  <div class="hero-actions" style="margin-bottom:0"><a class="btn btn-primary" href="${cfg.gameUrl}" target="_blank" rel="noopener">${g.play}</a><a class="btn btn-secondary" href="${href(lang, '/games/')}">${g.more}</a></div></div></article>
</div></section>
<section class="section" id="affinity"><div class="container">
  ${sectionHead('eyebrow-game', 'Attributes', L ? '8属性の相性' : 'The 8 attributes', L ? '属性の相性が、バトル数よりも先に勝敗を決めます。' : 'The attribute matchup decides a battle before the numbers do.')}
  ${affinityBox(lang, true)}
</div></section>
<section class="section" id="cards"><div class="container">
  ${sectionHead('eyebrow-game', 'Cards', L ? 'カード一覧' : 'Cards', L ? `ゲームに登場するカードの一部です。全${CARDLIST.length}枚は図鑑で見られます。` : `A selection of the cards in the game. See all ${CARDLIST.length} in the card database.`, `<a class="pillar-link" href="${href(lang, '/cards/')}">${L ? `全${CARDLIST.length}枚の図鑑を見る →` : `All ${CARDLIST.length} cards →`}</a>`)}
  ${galleryHtml(lang)}
</div></section>
${SHOW_MANGA ? `<section class="section" id="manga"><div class="container">
  ${sectionHead('eyebrow-manga', 'Pillar 02 — Manga', 'MANGA', L ? 'オリジナル漫画。準備ができ次第、順次公開します。' : 'Original manga, published as it becomes ready.')}
  <div class="cards-3col">${mangaCards(lang)}</div>
</div></section>` : ''}
<section class="section" id="blog"><div class="container">
  ${sectionHead('eyebrow-blog', mg('Pillar 03 — Journal', 'Pillar 02 — Journal'), 'BLOG', L ? mg('ゲーム開発・漫画制作・スタジオ運営の記録。', 'ゲーム開発・スタジオ運営の記録。') : mg('Notes on game development, manga making and running the studio.', 'Notes on game development and running the studio.'), `<a class="pillar-link" href="${href(lang, '/blog/')}">${L ? 'すべての記事 →' : 'All posts →'}</a>`)}
  <div class="cards-3col">${latest.map((p) => postCard(lang, p)).join('\n')}</div>
</div></section>
<section class="section" id="support"><div class="container">${supportBox(lang, true)}</div></section>
<section class="section" id="about"><div class="container">${collabBox(lang)}</div></section>`;
  const graph = [ORG,
    { '@type': 'WebSite', '@id': BASE + '/#website', url: BASE + '/', name: cfg.siteName, inLanguage: LANGS, publisher: { '@id': ORG['@id'] } },
    { '@type': 'WebPage', '@id': abs(lang, '/') + '#webpage', url: abs(lang, '/'), name: t.siteTitle, description: t.siteDesc, inLanguage: lang, isPartOf: { '@id': BASE + '/#website' } }];
  page({ lang, route: '/', title: t.siteTitle, desc: t.siteDesc, main, graph, current: '' });
}

function collabBox(lang) {
  const L = lang === 'ja';
  return `<div class="collab-box"><div>
  <span class="section-eyebrow eyebrow-studio">Collaboration &amp; Studio Info</span>
  <h2 class="section-title" style="margin-bottom:14px">${L ? '企業コラボ・タイアップのご相談' : 'Collaborations & partnerships'}</h2>
  <p class="section-desc">${L ? mg('オリジナルカードゲームやオリジナル漫画を通じた、企業様・IPホルダー様・クリエイター様とのコラボレーションを募集しています。', 'オリジナルカードゲームを通じた、企業様・IPホルダー様・クリエイター様とのコラボレーションを募集しています。') : mg('I welcome collaborations with companies, IP holders and fellow creators through the card game and original manga.', 'I welcome collaborations with companies, IP holders and fellow creators through the card game.')}</p>
  <ul class="collab-points">
    <li><span>✦</span> ${L ? 'ゲーム内コラボカード・限定フィールド・コラボイベント' : 'In-game collaboration cards, limited fields and events'}</li>
    <li><span>✦</span> ${L ? mg('PR漫画・コラボ読み切り・キャラクター世界観の制作', 'キャラクター・世界観を活かしたPR企画の制作') : mg('Promotional manga, collaboration one-shots and character worldbuilding', 'Promotional projects built on the game\'s characters and world')}</li>
    <li><span>✦</span> ${L ? '日英バイリンガルでの国内外向けプロモーション発信' : 'Bilingual promotion for audiences in Japan and abroad'}</li>
  </ul>
  <div class="hero-actions" style="margin-bottom:0"><a class="btn btn-primary" ${contactAttrs(lang)}>${L ? 'お問い合わせ' : 'Contact'}</a><a class="btn btn-secondary" href="${href(lang, '/collab/')}">${L ? 'コラボの詳細を見る' : 'Collaboration details'}</a></div></div>
  <aside class="studio-spec" aria-label="${L ? 'スタジオ概要' : 'Studio overview'}"><dl>
    <div><dt>Studio</dt><dd>Yu-ki Studio${L ? '（ユーキスタジオ）' : ''}</dd></div>
    <div><dt>${L ? '代表' : 'Founder'}</dt><dd>${esc(cfg.author)}</dd></div>
    <div><dt>${L ? '活動内容' : 'Activities'}</dt><dd>${L ? mg('デジタルカードゲーム開発 / オリジナル漫画制作 / ブログ運営', 'デジタルカードゲーム開発 / ブログ運営') : mg('Digital card game development / Original manga / Blog', 'Digital card game development / Blog')}</dd></div>
    <div><dt>${L ? '言語' : 'Languages'}</dt><dd>日本語 / English</dd></div>
  </dl></aside></div>`;
}

/* ------------------------------------------------------------ support / donate */
function supportBox(lang, compact = false) {
  const L = lang === 'ja';
  // Show only the services that have a URL in content/support.json. Japanese pages list OFUSE first, English pages Ko-fi first.
  const services = [
    ['ofuse', L ? 'OFUSEで応援する（国内・100円〜）' : 'Support on OFUSE (Japan)'],
    ['kofi', L ? 'Ko-fiで応援する（海外向け）' : 'Support on Ko-fi (Global)'],
  ];
  if (!L) services.reverse();
  const live = services.filter(([k]) => SUPPORT[k]);
  const buttons = live.length
    ? live.map(([k, label], i) => `<a class="btn ${i === 0 ? 'btn-primary' : 'btn-secondary'}" href="${esc(SUPPORT[k])}" target="_blank" rel="noopener noreferrer">${label}</a>`).join('\n      ')
    : `<span class="btn btn-primary is-disabled" aria-disabled="true">${L ? '応援ページを準備中です' : 'Support page coming soon'}</span>`;
  const goals = [
    [gameIcon('card'), L ? '新しいカードの制作' : 'New cards', L ? 'イラスト・効果・バランス調整にかかる時間と費用に。' : 'Art, effects and balancing for new cards.'],
    [gameIcon('app'), L ? 'アプリ版の公開' : 'Mobile & PC apps', L ? 'Google Play などへの登録費用や、動作確認用の端末に。' : 'Store registration fees and test devices for the app release.'],
    [gameIcon('site'), L ? 'サイト・運営の維持' : 'Site & operations', L ? '独自ドメイン、アクセス解析、英語版の整備に。' : 'A custom domain, analytics and the English version.'],
  ];
  const sup = SUPPORT.supporters || [];
  const slots = sup.length
    ? sup.map((s) => `<div class="supporter-chip"><i>✦</i> <span>${esc(s.name)}</span></div>`).join('')
    : [L ? 'ここに最初のサポーターのお名前が入ります' : 'Your name could be the first one here', L ? 'ご希望の方のみ掲載します' : 'Listed only if you wish', L ? 'ニックネームでも掲載できます' : 'Nicknames are welcome'].map((x) => `<div class="supporter-chip is-empty"><i>✦</i> <span>${x}</span></div>`).join('');
  return `<div class="support-box${compact ? ' compact' : ''}">
  <div class="support-main">
    <span class="section-eyebrow eyebrow-donate">${L ? 'Support' : 'Support the studio'}</span>
    <h2 class="section-title" style="margin-bottom:12px">${L ? '開発を応援する' : 'Support development'}</h2>
    <p class="section-desc">${L
      ? 'Yu-ki Studio は、個人で『Dragon and Wizards: Arcana』を開発しています。ゲームは無料で遊べます。気に入っていただけたら、続きを作るための応援をいただけるとうれしいです。'
      : 'Yu-ki Studio is a one-person studio building Dragon and Wizards: Arcana. The game is free to play. If you enjoy it, your support helps me keep making it.'}</p>
    <div class="support-goals">${goals.map(([i, t, d]) => `<div class="support-goal"><span aria-hidden="true">${i}</span><div><strong>${t}</strong><p>${d}</p></div></div>`).join('')}</div>
    <div class="support-buttons">
      ${buttons}
    </div>
    ${SUPPORT.kofi ? `<p class="support-note">${L
      ? 'Ko-fi のカード決済は、Visa・Mastercard などに対応しています（JCB は非対応）。Apple Pay・Google Pay も使えます。'
      : 'Ko-fi accepts Visa, Mastercard and more, plus Apple Pay and Google Pay (JCB is not supported).'}</p>` : ''}
    <p class="support-note">${L
      ? '※ご支援は任意のクリエイター応援（チップ）です。特定の機能やカードの実装をお約束するものではありません。お支払いは各サービス上で行われ、当サイトがカード番号や個人情報を取得・保存することはありません。'
      : 'Support is an optional tip for the creator and does not promise any specific feature or card. Payments are handled entirely by the service you choose; this site never receives or stores your card or personal details.'}</p>
  </div>
  <aside class="supporters-board" aria-label="${L ? 'サポーター一覧' : 'Supporters'}">
    <div class="supporters-header"><h3>${L ? 'サポーター一覧' : 'Supporters'}</h3><span class="supporters-badge">${L ? 'ご希望の方のみ掲載' : 'Opt-in only'}</span></div>
    <p class="supporters-desc">${L ? 'ご支援いただいた方のうち、掲載を希望された方のお名前（ニックネーム可）をここに載せて、感謝をお伝えします。' : 'Supporters who ask to be listed are thanked here by name or nickname.'}</p>
    <div class="supporters-slots">${slots}</div>
  </aside>
</div>`;
}
function buildSupport(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[T[lang].nav.support, null]]);
  const ways = L
    ? [['🎮', '遊んで感想を聞かせる', '体験版を遊んで、気づいたことをSNSなどで教えてください。バランス調整の大きな手がかりになります。'], ['📣', '友だちに紹介する', 'X・配信・ブログでの紹介は、いちばん助かる応援です。配信や動画での利用もOKです。'], ['🤝', 'コラボ・お仕事のご相談', '企業様・クリエイター様とのタイアップを募集しています。']]
    : [['🎮', 'Play and share feedback', 'Try the demo and tell me what you notice — it directly shapes the balance.'], ['📣', 'Spread the word', 'Posts, streams and videos about the game help the most.'], ['🤝', 'Collaborations', 'Open to partnerships with companies and creators.']];
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-donate">Support</span><h1 class="page-title">${L ? '開発を応援する' : 'Support development'}</h1>
  <p class="page-lead">${L ? 'ご支援でも、遊んで広めることでも、どちらも力になります。 Yuki Sakai' : 'Money helps, and so does playing and sharing. Both keep the game going.'}</p></div></section>
<section class="section"><div class="container">${supportBox(lang)}</div></section>
<section class="section"><div class="container">
  <h2 class="section-title" style="margin-bottom:18px">${L ? 'その他の応援' : 'Other ways to help'}</h2>
  <div class="support-goals three">${ways.map(([i, t, d]) => `<div class="support-goal"><span aria-hidden="true">${i}</span><div><strong>${t}</strong><p>${d}</p></div></div>`).join('')}</div>
  <p style="margin-top:22px"><a class="pillar-link" href="${href(lang, '/collab/')}">${L ? '企業の皆さまはこちら（コラボ募集） →' : 'Collaboration & contact →'}</a></p>
</div></section>`;
  page({
    lang, route: '/support/', current: 'support', main, graph: [ORG, bc.json],
    title: L ? '開発を応援する' : 'Support development',
    desc: L ? 'オリジナルカードゲーム『Dragon and Wizards: Arcana』の開発を応援する方法と、サポーター一覧のご案内です。' : 'Ways to support the development of the original card game Dragon and Wizards: Arcana, and our supporters list.',
  });
}

/* ------------------------------------------------------------ site-wide support / collab band */
function ctaBand(lang, current) {
  if (current === 'support' || current === 'collab') return '';
  const L = lang === 'ja';
  return `<section class="cta-band" aria-label="${L ? '応援とコラボ' : 'Support and collaboration'}"><div class="container cta-band-inner">
    <div><strong>${L ? 'Yu-ki Studio を応援しませんか？' : 'Want to support Yu-ki Studio?'}</strong><span>${L ? 'ゲームは無料で遊べます。続きを作るための応援や、企業・クリエイターの皆さまとのコラボを受け付けています。' : 'The game is free to play. Support helps me keep building it, and we welcome collaborations with companies and creators.'}</span></div>
    <div class="cta-band-actions"><a class="btn btn-primary" href="${href(lang, '/support/')}">${L ? '開発を応援する' : 'Support development'}</a><a class="btn btn-secondary" href="${href(lang, '/collab/')}">${L ? 'コラボを相談する' : 'Propose a collaboration'}</a></div>
  </div></section>`;
}

/* ------------------------------------------------------------ collaboration page */
function buildCollab(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[T[lang].nav.collab, null]]);
  const menus = L ? [
    ['🃏', 'ゲーム内コラボ', 'コラボカード、限定フィールド、期間限定イベントなど、ゲームの中での展開を一緒に考えます。'],
    ['📝', '紹介・PR制作', '制作ブログの記事や解説、漫画（準備中）で、商品・サービス・作品をゲームの世界観に合わせて紹介します。'],
    ['🌏', '日英バイリンガル発信', 'サイトとブログを日本語と英語で発信しているため、国内外の読者に向けた紹介ができます。'],
    ['🤝', '協賛・スポンサー', '開発を支援していただく形です。サポーター一覧への社名・ブランド名の掲載など、内容はご相談で決めます。'],
  ] : [
    ['🃏', 'In-game collaboration', 'Collab cards, limited fields and time-limited events: we design them with you inside the game.'],
    ['📝', 'Features & PR', 'Articles on the studio blog (and manga, in preparation) that present your product, service or work in the world of the game.'],
    ['🌏', 'Bilingual promotion', 'The site and blog run in Japanese and English, so we can reach readers at home and abroad.'],
    ['🤝', 'Sponsorship', 'Support development as a sponsor. Details such as listing your company or brand on the supporters page are agreed together.'],
  ];
  const steps = L
    ? ['お問い合わせ：下のボタンから、ご相談内容をお送りください。', 'ヒアリング：目的・予算・スケジュールを伺い、できることをお返事します。', '企画のご提案：内容・費用・納期をまとめてご提案します。', '制作・確認：制作の途中で、ご確認をいただきながら進めます。', '公開・振り返り：公開後に、結果を一緒に振り返ります。']
    : ['Inquiry: send us your idea with the button below.', 'Hearing: we ask about your goals, budget and schedule and reply with what is possible.', 'Proposal: we put together content, cost and timeline.', 'Production: we work with you and check in as it takes shape.', 'Release & review: after publishing, we look at the results together.'];
  const tell = L
    ? ['会社名・ブランド名と、ご担当者さまのお名前', '実現したいこと（例：商品の認知、イベント告知、ゲーム内コラボ）', '希望する時期とご予算の目安', '参考になる資料やURL（あれば）']
    : ['Your company or brand and a contact person', 'What you want to achieve (e.g. awareness, an event announcement, an in-game collab)', 'Preferred timing and a rough budget', 'Any reference material or URLs'];
  const notes = L
    ? ['費用・条件は、内容に応じて個別にご相談します。', 'ゲームの世界観に合わない場合や、公序良俗に反する内容は、お断りすることがあります。', '商標・画像・音声などの権利は、事前にご確認のうえ、必要な許諾をご用意ください。', '個人のスタジオのため、お返事までお時間をいただくことがあります。']
    : ['Cost and terms are discussed case by case.', 'We may decline proposals that do not fit the game\'s world or that conflict with public order and morals.', 'Please confirm rights (trademarks, images, audio) in advance and provide the permissions needed.', 'We are a small independent studio, so replies may take a little time.'];
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-studio">Collaboration</span><h1 class="page-title">${L ? '企業・クリエイターの皆さまへ' : 'For companies and creators'}</h1>
  <p class="page-lead">${L ? 'Yu-ki Studio では、オリジナルカードゲーム『Dragon and Wizards: Arcana』を通じたコラボレーションやタイアップを募集しています。' : 'Yu-ki Studio welcomes collaborations and tie-ups built around our original card game, Dragon and Wizards: Arcana.'}</p>
  <div class="hero-actions"><a class="btn btn-primary" ${contactAttrs(lang)}>${L ? 'コラボを相談する' : 'Propose a collaboration'}</a><a class="btn btn-secondary" href="${cfg.gameUrl}" target="_blank" rel="noopener">${L ? 'まずはゲームを遊ぶ（無料）' : 'Try the game first (free)'}</a></div></div></section>
<section class="section"><div class="container">
  ${sectionHead('eyebrow-studio', 'Menu', L ? '募集しているコラボ' : 'What we offer', L ? 'ここにない形でも、まずはお気軽にご相談ください。' : 'If your idea is not listed, please still get in touch.')}
  <div class="support-goals three">${menus.map(([i, t, d]) => `<div class="support-goal"><span aria-hidden="true">${i}</span><div><strong>${t}</strong><p>${d}</p></div></div>`).join('')}</div>
</div></section>
<section class="section"><div class="container prose-wide">
  <h2 class="section-title">${L ? 'いまの状況' : 'Where we are now'}</h2>
  <p>${L ? '個人で開発している小さなスタジオです。ゲームはWebブラウザの体験版を無料で公開していて、アプリ版は開発中です。アクセス数などの実績の数字は、集計ができ次第、資料としてご案内します。' : 'We are a small independent studio. The game is available free as a browser demo, and the app version is in development. We will share usage figures in a media sheet once we have them.'}</p>
  <h2 class="section-title" style="margin-top:28px">${L ? '進め方' : 'How it works'}</h2>
  <ol class="steps">${steps.map((s) => { const [a, b] = s.split(L ? '：' : ': '); return `<li><strong>${a}</strong> — ${b}</li>`; }).join('')}</ol>
  <h2 class="section-title" style="margin-top:28px">${L ? 'ご相談のときに教えてください' : 'What to include in your message'}</h2>
  <ul class="feature-list">${tell.map((x) => `<li>${x}</li>`).join('')}</ul>
  <h2 class="section-title" style="margin-top:28px">${L ? 'お願いとお約束' : 'Notes'}</h2>
  <ul class="feature-list">${notes.map((x) => `<li>${x}</li>`).join('')}</ul>
</div></section>
<section class="section"><div class="container">${collabBox(lang)}
  <p style="margin-top:22px"><a class="pillar-link" href="${href(lang, '/support/')}">${L ? '個人の方の応援はこちら →' : 'Individual supporters: support page →'}</a></p></div></section>`;
  page({
    lang, route: '/collab/', current: 'collab', main, graph: [ORG, bc.json],
    title: L ? '企業コラボ・タイアップのご相談' : 'Collaborations & partnerships',
    desc: L ? 'オリジナルカードゲーム『Dragon and Wizards: Arcana』のコラボ・タイアップ・協賛を募集しています。募集内容、進め方、ご相談時にお伝えいただきたいことをご案内します。' : 'Collaborations, tie-ups and sponsorships for the original card game Dragon and Wizards: Arcana — what we offer, how it works and what to include in your inquiry.',
  });
}

function buildGames(lang) {
  const { bc, html } = gameMain(lang);
  const g = GAME[lang];
  const graph = [ORG, bc.json, {
    '@type': 'VideoGame', name: g.name, description: g.summary, genre: ['Trading card game', 'Strategy'],
    applicationCategory: 'Game', gamePlatform: 'Web browser', url: cfg.gameUrl,
    author: { '@id': ORG['@id'] }, publisher: { '@id': ORG['@id'] },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
  }];
  page({
    lang, route: '/games/', current: 'games', main: html, graph,
    title: lang === 'ja' ? 'Dragon and Wizards: Arcana｜ブラウザで遊べる戦略カードゲーム' : 'Dragon and Wizards: Arcana | Browser Strategy Card Game',
    desc: lang === 'ja'
      ? '8属性の相性と地形・天候が戦局を動かす、Yu-ki Studio制作のオリジナル戦略カードゲーム『Dragon and Wizards: Arcana』。ブラウザ体験版を公開中、スマホ・PCアプリ版を開発中。'
      : 'Dragon and Wizards: Arcana, an original strategy card game by Yu-ki Studio where eight attributes, terrain and weather decide the fight. Browser demo available; mobile and PC apps in development.',
  });
}

function buildMangaIndex(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[T[lang].nav.manga, null]]);
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-manga">Original Manga</span><h1 class="page-title">${L ? '漫画 / Manga' : 'Manga'}</h1>
  <p class="page-lead">${L ? 'オリジナル漫画を、日本語と英語で公開していきます。' : 'Original manga, published in Japanese and English.'}</p></div></section>
<section class="section"><div class="container"><div class="cards-3col">${mangaCards(lang)}</div></div></section>`;
  page({
    lang, route: '/manga/', current: 'manga', main, graph: [ORG, bc.json],
    title: L ? 'オリジナル漫画' : 'Original Manga',
    desc: L ? 'Yu-ki Studioのオリジナル漫画一覧。個人制作の漫画を日本語・英語で、準備ができ次第スマホでも読みやすい形式で公開します。' : 'Original manga by Yu-ki Studio, published in Japanese and English.',
  });
}

function buildMangaSeries(lang, s) {
  const L = lang === 'ja', title = pick(s.title, lang);
  const bc = crumbs(lang, [[T[lang].nav.manga, '/manga/'], [title, null]]);
  const eps = (s.episodes || []).map((ep) => {
    const et = pick(ep.title, lang);
    return `<section class="episode" id="${esc(ep.id)}"><h2>${esc(et)}</h2>${ep.date ? `<p class="post-meta"><time datetime="${ep.date}">${ep.date.replace(/-/g, '.')}</time></p>` : ''}
    <div class="manga-reader">${(ep.pages || []).map((f, i) => `<img src="${href(lang, `/manga/${s.slug}/${f}`)}" alt="${esc(title)} — ${esc(et)} (${i + 1}/${ep.pages.length})" loading="${i === 0 ? 'eager' : 'lazy'}">`).join('')}</div></section>`;
  }).join('\n');
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-manga">${esc(pick(s.genre, lang) || 'Manga')}</span><h1 class="page-title">${esc(title)}</h1>
  <p class="page-lead">${esc(pick(s.description, lang))}</p></div></section>
<section class="section"><div class="container prose-wide">${eps || `<p>${COMING[lang].body}</p>`}</div></section>`;
  const dates = (s.episodes || []).map((e) => e.date).filter(Boolean).sort();
  page({
    lang, route: `/manga/${s.slug}/`, current: 'manga', main, lastmod: dates.length ? dates[dates.length - 1] : BUILD_DATE,
    image: s.cover ? `/manga/${s.slug}/${s.cover}` : undefined,
    graph: [ORG, bc.json, { '@type': 'ComicSeries', name: title, description: pick(s.description, lang), inLanguage: lang,
      author: { '@id': ORG['@id'] }, url: abs(lang, `/manga/${s.slug}/`) }],
    title, desc: pick(s.description, lang) || title,
  });
}

/* ------------------------------------------------------------- card catalog */
// cards.json keeps every card. A card with "hidden": true never appears in the game yet, so it is left out of the card list
// and its preview image is not published. Every card carries "set": 1 (in the starting deck) or 2 (first appears after a mode switch).
const CARDLIST_ALL = JSON.parse(fs.readFileSync(path.join(CONTENT, 'cards.json'), 'utf8'));
const CARDLIST = CARDLIST_ALL.filter((c) => !c.hidden);
const HIDDEN_CARD_IMAGES = new Set(CARDLIST_ALL.filter((c) => c.hidden).map((c) => c.img));
const SET_LABEL = {
  ja: { 1: '第1弾', 2: '第2弾', 3: '第3弾', advanced: 'アドバンスルールで登場', newdeck: '相手の「新デッキ」で登場' },
  en: { 1: 'Set 1', 2: 'Set 2', 3: 'Set 3', advanced: 'Appears in Advanced Rules', newdeck: "Appears in the opponent's New Deck" },
};
const ATTR_INFO = {
  fire:    { ja: '火', en: 'Fire',    icon: '🔥', cls: 'attr-fire' },
  water:   { ja: '水', en: 'Water',   icon: '💧', cls: 'attr-water' },
  wood:    { ja: '木', en: 'Wood',    icon: '🌿', cls: 'attr-wood' },
  metal:   { ja: '金', en: 'Metal',   icon: '⚔️', cls: 'attr-metal' },
  earth:   { ja: '土', en: 'Earth',   icon: '🪨', cls: 'attr-earth' },
  light:   { ja: '光', en: 'Light',   icon: '✨', cls: 'attr-light' },
  dark:    { ja: '闇', en: 'Dark',    icon: '🌙', cls: 'attr-dark' },
  phantom: { ja: '幻', en: 'Illusion', icon: '🔮', cls: 'attr-phantom' },
  item:    { ja: 'アイテム', en: 'Item', icon: '🛡️', cls: 'attr-item' },
  spell:   { ja: '呪文・罠', en: 'Spell / Trap', icon: '📜', cls: 'attr-spell' },
  field:   { ja: 'フィールド', en: 'Field', icon: '🏞️', cls: 'attr-field' },
};

function cardTile(lang, c, idx) {
  const L = lang === 'ja', t = c[lang], info = ATTR_INFO[c.attr] || ATTR_INFO.item;
  const other = L ? c.en.name : c.ja.name;
  const isMon = c.type === 'monster';
  const hay = [c.ja.name, c.en.name, c.ja.race, c.en.race, c.ja.terrain, c.en.terrain, c.ja.sub, c.en.sub, c.ja.ability, c.en.ability, c.rarity]
    .filter(Boolean).join(' ').toLowerCase();
  const rarityCls = c.rarity === 'UR' ? ' rarity-ur' : c.rarity === 'SR' ? ' rarity-sr' : '';
  const costLabel = isMon ? (L ? 'コスト ' : 'COST ') + c.cost : (L ? info.ja : info.en);
  const stats = isMon
    ? `<div class="tcg-stats"><div class="stat-pill"><span>${L ? 'バトル' : 'ATK'}</span><strong>${c.atk}</strong></div><div class="stat-pill"><span>${L ? 'ブロック' : 'DEF'}</span><strong>${c.def}</strong></div></div>
      <div class="tcg-meta-line">${L ? '種族：' : 'Race: '}<strong>${esc(t.race)}</strong> ｜ ${L ? '得意：' : 'Favored: '}${esc(t.terrain)}</div>`
    : `<div class="tcg-meta-line"><strong>${esc(t.sub || '')}</strong></div>`;
  return `<article class="tcg-card${rarityCls}" data-type="${c.type}" data-set="${c.set}" data-attr="${c.attr}" data-rarity="${c.rarity || ''}" data-order="${idx}" data-cost="${isMon ? c.cost : ''}" data-atk="${isMon ? c.atk : ''}" data-def="${isMon ? c.def : ''}" data-search="${esc(hay)}">
  <div>
    <div class="tcg-card-top"><span class="attr-badge ${info.cls}">${info.icon} ${esc(L ? info.ja : info.en)}</span><span class="cost-orb">${costLabel}${c.rarity ? `<span class="rarity-tag">${c.rarity}</span>` : ''}</span></div>
    <div class="tcg-img-wrap"><img class="tcg-img" src="/assets/images/cards/${c.img}" alt="${esc(t.name)}" width="420" height="591" loading="lazy" draggable="false">${ATTR_SEAL[c.attr] ? `<span class="attr-seal attr-seal-${c.attr}" aria-hidden="true">${ATTR_SEAL[c.attr]}</span>` : ''}</div>
    <h3 class="tcg-name">${esc(t.name)}</h3>
    <div class="tcg-subname">${esc(other)}</div>
    <div class="tcg-set tcg-set-${c.set}">${SET_LABEL[lang][c.set]}${c.first ? ` <span>· ${SET_LABEL[lang][c.first]}</span>` : ''}</div>
    ${stats}
  </div>
  <div class="tcg-ability">${esc(t.ability)}</div>
</article>`;
}

function buildCards(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[T[lang].nav.cards, null]]);
  const n = CARDLIST.length;
  const cnt = (f) => CARDLIST.filter(f).length;
  const typeTabs = [
    ['all', L ? 'すべて' : 'All', n],
    ['monster', L ? 'モンスター' : 'Monsters', cnt((c) => c.type === 'monster')],
    ['item', L ? 'アイテム・呪文' : 'Items & Spells', cnt((c) => c.type === 'item')],
    ['field', L ? 'フィールド・資源' : 'Field & Energy', cnt((c) => c.type === 'field')],
  ];
  const setTabs = [['all', L ? 'すべての弾' : 'All sets', n], [1, SET_LABEL[lang][1], cnt((c) => c.set === 1)], [2, SET_LABEL[lang][2], cnt((c) => c.set === 2)], [3, SET_LABEL[lang][3], cnt((c) => c.set === 3)]];
  const attrTabs = ['fire', 'water', 'wood', 'metal', 'earth', 'light', 'dark', 'phantom'];
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-game">Official Card Database</span><h1 class="page-title">${L ? 'カード一覧' : 'Card List'}</h1>
  <p class="page-lead">${L ? `『Dragon and Wizards: Arcana』に登場する全${n}枚のカードです。種類・弾・属性での絞り込みや、名前・種族・能力での検索ができます。` : `All ${n} cards in Dragon and Wizards: Arcana. Filter by type, set and attribute, or search by name, race and ability.`}</p>
  <p class="set-note">${L
    ? `<strong>第1弾（${CARDLIST.filter((c) => c.set === 1).length}枚）</strong>：最初のカード。<strong>第2弾（${CARDLIST.filter((c) => c.set === 2).length}枚）</strong>：アドバンスルールで初めて登場する呪文${CARDLIST.filter((c) => c.first === 'advanced').length}枚と、相手の「新デッキ」で初めて登場するモンスター${CARDLIST.filter((c) => c.first === 'newdeck').length}体。<strong>第3弾（${CARDLIST.filter((c) => c.set === 3).length}枚）</strong>：2026年12月13日に追加した新カード（モンスター13・アイテム5・フィールド1）です。`
    : `<strong>Set 1 (${CARDLIST.filter((c) => c.set === 1).length} cards)</strong>: the original cards. <strong>Set 2 (${CARDLIST.filter((c) => c.set === 2).length} cards)</strong>: ${CARDLIST.filter((c) => c.first === 'advanced').length} spells that first appear in Advanced Rules and ${CARDLIST.filter((c) => c.first === 'newdeck').length} monsters that first appear in the opponent\'s New Deck. <strong>Set 3 (${CARDLIST.filter((c) => c.set === 3).length} cards)</strong>: the new cards with art added on December 13, 2026 (13 monsters, 5 items and 1 field).`}</p></div></section>
<section class="section"><div class="container">
  <div class="catalog-controls">
    <div class="catalog-top-row">
      <div class="type-tabs" role="group" aria-label="${L ? 'カード種類フィルター' : 'Card type filter'}">${typeTabs.map(([k, label, num], i) =>
        `<button type="button" class="cat-tab${i === 0 ? ' active' : ''}" data-type-filter="${k}">${label} (${num})</button>`).join('')}</div>
      <div class="search-wrap">
        <input type="search" id="cardSearchInput" class="card-search-input" placeholder="${L ? 'カード名・種族・能力で検索...' : 'Search by name, race or ability...'}" aria-label="${L ? 'カード検索' : 'Search cards'}">
        <select id="cardSortSelect" class="card-sort-select" aria-label="${L ? 'カードの並び替え' : 'Sort cards'}">
          <option value="featured">${L ? '並び順：標準' : 'Sort: default'}</option>
          <option value="rarity">${L ? 'レア度順 (UR/SR)' : 'Rarity (UR/SR)'}</option>
          <option value="atk">${L ? 'バトル数が高い順' : 'Highest ATK'}</option>
          <option value="def">${L ? 'ブロック値が高い順' : 'Highest DEF'}</option>
          <option value="cost">${L ? 'コストが低い順' : 'Lowest cost'}</option>
        </select>
      </div>
    </div>
    <div class="catalog-top-row">
      <div class="type-tabs" role="group" aria-label="${L ? '弾フィルター' : 'Set filter'}">${setTabs.map(([k, label, num], i) =>
        `<button type="button" class="cat-tab${i === 0 ? ' active' : ''}" data-set-filter="${k}">${label} (${num})</button>`).join('')}</div>
    </div>
    <div class="catalog-top-row">
      <div class="attr-tabs" role="group" aria-label="${L ? '属性フィルター' : 'Attribute filter'}"><button type="button" class="cat-tab active" data-attr-filter="all">${L ? '全属性' : 'All attributes'}</button>${attrTabs.map((a) =>
        `<button type="button" class="cat-tab" data-attr-filter="${a}">${ATTR_INFO[a].icon} ${L ? ATTR_INFO[a].ja : ATTR_INFO[a].en}</button>`).join('')}</div>
      <div class="card-count-status" id="cardCountStatus" aria-live="polite" data-total="${n}" data-tpl="${L ? '全 {t} 枚中 {n} 枚を表示' : 'Showing {n} of {t} cards'}">${L ? `全 ${n} 枚中 ${n} 枚を表示` : `Showing ${n} of ${n} cards`}</div>
    </div>
  </div>
  <div class="tcg-grid" id="tcgGrid">
${CARDLIST.map((c, i) => cardTile(lang, c, i)).join('\n')}
  </div>
  <div class="empty-state" id="emptyState">${L ? '条件に一致するカードが見つかりませんでした。フィルターや検索語を変更してお試しください。' : 'No cards match. Try changing the filters or the search.'}</div>
  <p class="gallery-note">${L ? '※公式サイトの画像は、縮小・透かし入りの公開用です。数値や効果は開発中のため、今後変わる場合があります。' : 'Images on this site are reduced-size, watermarked previews. Numbers and effects may change during development.'}</p>
</div></section>`;
  page({
    lang, route: '/cards/', current: 'cards', main, graph: [ORG, bc.json],
    title: L ? `カード一覧｜Dragon and Wizards: Arcana 全${n}枚` : `Card List | Dragon and Wizards: Arcana — All ${n} Cards`,
    desc: L ? `Yu-ki Studio制作のオリジナル戦略カードゲーム『Dragon and Wizards: Arcana』の全${n}枚のカード一覧。属性・種族・能力で検索できます。`
            : `All ${n} cards of Yu-ki Studio's strategy card game Dragon and Wizards: Arcana. Search by attribute, race and ability.`,
  });
}

/* ------------------------------------------------------------ deck recipes */
const DECKS = JSON.parse(fs.readFileSync(path.join(CONTENT, 'decks.json'), 'utf8'));
const CARD_BY_ID = Object.fromEntries(CARDLIST.map((c) => [c.id, c]));
function deckStats(d) {
  const mon = d.list.filter(([id]) => CARD_BY_ID[id].type === 'monster');
  const monN = mon.reduce((s, [, n]) => s + n, 0);
  const avg = mon.reduce((s, [id, n]) => s + CARD_BY_ID[id].cost * n, 0) / monN;
  const energy = d.list.filter(([id]) => id === 'e01').reduce((s, [, n]) => s + n, 0);
  const field = d.list.filter(([id]) => CARD_BY_ID[id].attr === 'field' && id !== 'e01').reduce((s, [, n]) => s + n, 0);
  const item = d.list.filter(([id]) => CARD_BY_ID[id].type === 'item').reduce((s, [, n]) => s + n, 0);
  const curve = [1, 2, 3].map((k) => mon.filter(([id]) => CARD_BY_ID[id].cost === k).reduce((s, [, n]) => s + n, 0));
  return { monN, avg, energy, field, item, curve };
}
function deckCard(lang, d) {
  const L = lang === 'ja', t = d[lang], st = deckStats(d);
  const row = ([id, n]) => {
    const c = CARD_BY_ID[id], info = ATTR_INFO[c.attr] || ATTR_INFO.item;
    const meta = c.type === 'monster' ? `<span class="deck-cost">${L ? 'コスト' : 'Cost'} ${c.cost}</span>` : '';
    return `<li><span class="deck-n">×${n}</span><span class="attr-dot ${info.cls}" aria-hidden="true">${info.icon}</span><span class="deck-name">${esc(c[lang].name)}</span>${meta}</li>`;
  };
  const groups = [
    [L ? 'モンスター' : 'Monsters', (c) => c.type === 'monster'],
    [L ? 'アイテム' : 'Items', (c) => c.type === 'item'],
    [L ? 'フィールド' : 'Field cards', (c) => c.attr === 'field' && c.id !== 'e01'],
    [L ? 'エナジー' : 'Energy', (c) => c.id === 'e01'],
  ].map(([label, f]) => {
    const rows = d.list.filter(([id]) => f(CARD_BY_ID[id]));
    const num = rows.reduce((s, [, n]) => s + n, 0);
    return `<div class="deck-group"><h4>${label} <span>${num}</span></h4><ul>${rows.map(row).join('')}</ul></div>`;
  }).join('');
  const copy = d.list.map(([id, n]) => `${n} ${CARD_BY_ID[id][lang].name}`).join('\n');
  const level = ['', L ? '入門' : 'Beginner', L ? '中級' : 'Intermediate', L ? '上級' : 'Advanced'][d.level];
  const keys = d.key.map((id) => `<img src="/assets/images/cards/${CARD_BY_ID[id].img}" alt="${esc(CARD_BY_ID[id][lang].name)}" width="420" height="591" loading="lazy" draggable="false">`).join('');
  return `<article class="deck-card" id="${d.id}">
  <div class="deck-head">
    <div class="deck-keys" aria-hidden="false">${keys}</div>
    <div>
      <span class="tag-pill deck-level-${d.level}">${L ? '難易度' : 'Level'}：${level}</span>
      <h2 class="deck-title">${esc(t.name)}</h2>
      <p class="deck-tag">${esc(t.tag)}</p>
      <div class="deck-stats">
        <span><strong>50</strong> ${L ? '枚' : 'cards'}</span>
        <span>${L ? 'モンスター' : 'Monsters'} <strong>${st.monN}</strong></span>
        <span>${L ? 'アイテム' : 'Items'} <strong>${st.item}</strong></span>
        <span>${L ? 'フィールド' : 'Fields'} <strong>${st.field}</strong></span>
        <span>${L ? 'エナジー' : 'Energy'} <strong>${st.energy}</strong></span>
        <span>${L ? '平均コスト' : 'Avg. cost'} <strong>${st.avg.toFixed(1)}</strong></span>
        <span>${L ? 'コスト1/2/3' : 'Cost 1/2/3'} <strong>${st.curve.join(' / ')}</strong></span>
      </div>
      <p class="deck-how">${esc(t.how)}</p>
      <div class="deck-pc">
        <div><h4>${L ? '強み' : 'Strengths'}</h4><ul>${t.pros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><h4>${L ? '弱み' : 'Weaknesses'}</h4><ul>${t.cons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>
    </div>
  </div>
  <div class="deck-list">${groups}</div>
  <div class="deck-actions"><button type="button" class="btn btn-secondary" data-copy-deck="${esc(copy)}" data-copied="${L ? 'コピーしました' : 'Copied!'}" data-label="${L ? 'デッキリストをコピー' : 'Copy deck list'}">${L ? 'デッキリストをコピー' : 'Copy deck list'}</button></div>
</article>`;
}
function buildDecks(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[T[lang].nav.decks, null]]);
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-game">Deck Recipes</span><h1 class="page-title">${L ? 'デッキレシピ' : 'Deck Recipes'}</h1>
  <p class="page-lead">${L ? '現在のカードプールから組んだ、50枚のデッキレシピです。遊び方のタイプ別に5つ用意しました。' : 'Five 50-card recipes built from the current card pool, one for each style of play.'}</p></div></section>
<section class="section"><div class="container">
  <div class="deck-note"><strong>${L ? 'ご注意' : 'Please note'}</strong>${L
    ? 'いまのWeb体験版では、山札は自動で組まれ、自分でデッキを作る機能はまだありません。このレシピは、遊び方の参考と、今後のデッキ構築機能に向けた案です（同じ名前のカードは2枚まで、エナジーは12〜13枚を目安にしています）。数値や効果は開発中のため、変わる場合があります。'
    : 'In the current web demo your deck is built automatically; deck building is not available yet. These recipes are play suggestions and a preview of what deck building will support (up to 2 copies of a card, about 12–13 Energy). Numbers and effects may change during development.'}</div>
  <nav class="deck-index" aria-label="${L ? 'レシピ一覧' : 'Recipes'}">${DECKS.map((d) => `<a href="#${d.id}">${esc(d[lang].name)}</a>`).join('')}</nav>
  <div class="deck-stack">${DECKS.map((d) => deckCard(lang, d)).join('\n')}</div>
  <p class="gallery-note">${L ? '※画像は縮小・透かし入りの公開用です。' : 'Images are reduced-size, watermarked previews.'}</p>
  <p class="deck-more"><a class="pillar-link" href="${href(lang, '/cards/')}">${L ? 'カード一覧を見る →' : 'Browse all cards →'}</a></p>
</div></section>`;
  page({
    lang, route: '/decks/', current: 'decks', main, graph: [ORG, bc.json],
    title: L ? 'デッキレシピ｜Dragon and Wizards: Arcana' : 'Deck Recipes | Dragon and Wizards: Arcana',
    desc: L ? `『Dragon and Wizards: Arcana』のデッキレシピ${DECKS.length}種。ドラゴン速攻・鉄壁カウンター・知略コンボ・猛毒妨害・初心者向けバランスの50枚デッキリストを公開。`
            : `${DECKS.length} deck recipes for Dragon and Wizards: Arcana: dragon aggro, iron-wall counter, tactics engine, venom disruption and a starter balance deck — 50-card lists.`,
  });
}

function buildBlogIndex(lang) {
  const L = lang === 'ja', posts = postsOf(lang), bc = crumbs(lang, [[T[lang].nav.blog, null]]);
  const cats = [...new Set(posts.map((p) => p.category))];
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-blog">Creator Journal &amp; Devlog</span><h1 class="page-title">${L ? 'ブログ / Blog' : 'Blog'}</h1>
  <p class="page-lead">${L ? mg('ゲーム開発・漫画制作・スタジオ運営の記録。', 'ゲーム開発・スタジオ運営の記録。') : mg('Notes on game development, manga making and running a one-person studio.', 'Notes on game development and running a one-person studio.')}</p>
  <div class="filter-bar" role="group" aria-label="${L ? 'カテゴリー' : 'Categories'}"><button type="button" class="filter-btn active" data-filter="all">${T[lang].all}</button>${cats.map((c) => `<button type="button" class="filter-btn" data-filter="${esc(c)}">${esc(T[lang].cat[c] || c)}</button>`).join('')}</div></div></section>
<section class="section"><div class="container"><div class="cards-3col">${posts.map((p) => postCard(lang, p)).join('\n')}</div></div></section>`;
  page({
    lang, route: '/blog/', current: 'blog', main, graph: [ORG, bc.json],
    title: L ? mg('ブログ｜ゲーム開発・漫画制作・スタジオ運営', 'ブログ｜ゲーム開発・スタジオ運営') : mg('Blog | Game Development, Manga & Studio Notes', 'Blog | Game Development & Studio Notes'),
    desc: L ? mg('Yu-ki Studioの制作ブログ。オリジナルカードゲームのルール設計、漫画制作の裏側、個人スタジオ運営の記録を日英で発信しています。', 'Yu-ki Studioの制作ブログ。オリジナルカードゲームのルール設計や個人スタジオ運営の記録を日英で発信しています。') : mg('The Yu-ki Studio blog: card game rules design, manga making and running a one-person creative studio.', 'The Yu-ki Studio blog: card game rules design and running a one-person creative studio.'),
  });
}

function buildPost(p) {
  const lang = p.lang, L = lang === 'ja', t = T[lang];
  const bc = crumbs(lang, [[t.nav.blog, '/blog/'], [p.title, null]]);
  const alts = POSTS.filter((q) => q.slug === p.slug).map((q) => q.lang);
  const others = postsOf(lang).filter((q) => q.slug !== p.slug).slice(0, 3);
  const img = p.image ? `/blog/${p.slug}/${p.image}` : undefined;
  const main = `<article class="post"><header class="page-hero"><div class="container">${bc.nav}
  <div class="card-meta"><span class="blog-cat">${esc(t.cat[p.category] || p.category)}</span><span>・</span><time datetime="${p.date}">${p.date.replace(/-/g, '.')}</time>${p.updated !== p.date ? `<span>・</span><span>${t.updated} <time datetime="${p.updated}">${p.updated.replace(/-/g, '.')}</time></span>` : ''}</div>
  <h1 class="page-title">${esc(p.title)}</h1><p class="page-lead">${esc(p.description)}</p></div></header>
  <div class="container"><div class="prose">${p.html}</div></div></article>
${others.length ? `<section class="section"><div class="container">${sectionHead('eyebrow-blog', 'More', L ? 'ほかの記事' : 'More posts', '')}<div class="cards-3col">${others.map((q) => postCard(lang, q)).join('\n')}</div></div></section>` : ''}`;
  page({
    lang, route: `/blog/${p.slug}/`, current: 'blog', main, alts, type: 'article', image: img, lastmod: p.updated,
    graph: [ORG, bc.json, { '@type': 'BlogPosting', headline: p.title, description: p.description, inLanguage: lang,
      datePublished: p.date, dateModified: p.updated, mainEntityOfPage: abs(lang, `/blog/${p.slug}/`),
      image: BASE + (img || '/assets/images/og-default.png'),
      author: { '@type': 'Person', name: cfg.author }, publisher: { '@id': ORG['@id'] } }],
    title: p.title, desc: p.description,
  });
}

function buildAbout(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[T[lang].nav.about, null]]);
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-studio">About</span><h1 class="page-title">${L ? 'Yu-ki Studio について' : 'About Yu-ki Studio'}</h1>
  <p class="page-lead">${L ? mg('個人で、ゲーム・漫画・ブログを作っている小さなクリエイティブスタジオです。', '個人で、ゲームとブログを作っている小さなクリエイティブスタジオです。') : mg('A small, independent creative studio making games, manga and a blog on its own.', 'A small, independent creative studio making games and a blog on its own.')}</p></div></section>
<section class="section"><div class="container prose-wide">
  <h2>${L ? '活動内容' : 'What we do'}</h2>
  <p>${L ? mg('オリジナルの戦略カードゲーム『Dragon and Wizards: Arcana』の開発、オリジナル漫画の制作、そしてその過程を記録するブログの運営を行っています。サイトは日本語と英語の両方で公開しています。', 'オリジナルの戦略カードゲーム『Dragon and Wizards: Arcana』の開発と、その過程を記録するブログの運営を行っています。サイトは日本語と英語の両方で公開しています。') : mg('We develop the original strategy card game "Dragon and Wizards: Arcana", create original manga, and document the process on a blog. The site is published in both Japanese and English.', 'We develop the original strategy card game "Dragon and Wizards: Arcana" and document the process on a blog. The site is published in both Japanese and English.')}</p>
</div></section>
<section class="section"><div class="container">${collabBox(lang)}</div></section>`;
  page({
    lang, route: '/about/', current: 'about', main, graph: [ORG, bc.json, { '@type': 'AboutPage', url: abs(lang, '/about/'), name: L ? 'Yu-ki Studio について' : 'About Yu-ki Studio' }],
    title: L ? 'About｜Yu-ki Studio とコラボのご相談' : 'About | Yu-ki Studio & Collaborations',
    desc: L ? '個人クリエイティブスタジオ Yu-ki Studio の活動内容と、企業コラボ・タイアップ・お仕事のご相談窓口のご案内です。' : 'What Yu-ki Studio does, and how to get in touch about collaborations, partnerships and projects.',
  });
}

function buildDrawCalc(lang) {
  const bc = crumbs(lang, [['計算ツール', null]]);
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-blog">Tools</span><h1 class="page-title">デッキドロー確率 計算ツール</h1>
  <p class="page-lead">デッキ枚数・対象カードの枚数・見る枚数を入れると、引ける確率をその場で計算します。ブログ「<a href="/blog/deck-draw-probability/">デッキドロー確率論</a>」の計算式（超幾何分布）と同じ計算です。</p></div></section>
<section class="section"><div class="container prose-wide">
  <div class="dc-inputs">
    <label>デッキ枚数（N）<input id="dc-N" type="number" inputmode="numeric" value="40" min="1"></label>
    <label>対象カードの枚数（K）<input id="dc-K" type="number" inputmode="numeric" value="3" min="0"></label>
    <label>見る枚数（n）<input id="dc-n" type="number" inputmode="numeric" value="5" min="1"></label>
  </div>
  <p class="dc-summary" id="summary" aria-live="polite"></p>
  <div class="dc-dist" aria-hidden="true"><span class="dc-b0" id="b0"></span><span class="dc-b1" id="b1"></span><span class="dc-b2" id="b2"></span></div>
  <div class="dc-legend"><span><i class="dc-b0"></i>引けない（0枚）</span><span><i class="dc-b1"></i>ちょうど1枚</span><span><i class="dc-b2"></i>ダブる（2枚以上）</span></div>
  <div class="dc-result">
    <div class="dc-tile"><div class="k">引けない</div><div class="s">対象カードが0枚</div><div class="v" id="r0">-</div><div class="d" id="d0"></div></div>
    <div class="dc-tile"><div class="k">ちょうど1枚</div><div class="s">1枚だけ手札に来る</div><div class="v" id="r1">-</div><div class="d" id="d1"></div></div>
    <div class="dc-tile"><div class="k">ダブる</div><div class="s">2枚以上手札に来る</div><div class="v" id="rge2">-</div><div class="d" id="d2"></div></div>
    <div class="dc-tile dc-main"><div class="k">引ける</div><div class="s">1枚以上手札に来る</div><div class="v" id="rge1">-</div><div class="d" id="dg"></div></div>
  </div>
  <p class="dc-err" id="dc-err"></p>
  <p class="note">戻さずに引く（超幾何分布）前提の計算です。「見る枚数」は、初手の枚数にドローした枚数を足した合計です。</p>
</div></section>
<script src="/assets/js/draw-calc.js?v=${VER}"></script>`;
  page({
    lang, route: '/tools/draw-probability/', current: 'blog', main, alts: ['ja'], graph: [ORG, bc.json],
    title: 'デッキドロー確率 計算ツール', desc: 'デッキ枚数・対象カードの枚数・見る枚数から、カードを引ける確率をその場で計算します。TCGの初手・ドロー確率を超幾何分布で求めます。',
  });
}

function buildContact(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[L ? 'お問い合わせ' : 'Contact', null]]);
  const cats = L
    ? [['collab', 'コラボ・タイアップのご相談'], ['game', 'ゲームについて'], ['bug', '不具合の報告'], ['other', 'その他']]
    : [['collab', 'Collaboration / partnership'], ['game', 'About the game'], ['bug', 'Bug report'], ['other', 'Other']];
  const main = `<section class="page-hero"><div class="container">${bc.nav}
  <span class="section-eyebrow eyebrow-studio">Contact</span><h1 class="page-title">${L ? 'お問い合わせ' : 'Contact'}</h1>
  <p class="page-lead">${L ? 'コラボ・タイアップのご相談、ゲームへのご意見・不具合の報告など、お気軽にご連絡ください。内容を確認して、メールでお返事します。' : 'Collaboration ideas, feedback or bug reports are all welcome. I read every message and reply by email.'}</p></div></section>
<section class="section"><div class="container">
  <form class="contact-form" id="contact-form" method="post" action="${href(lang, '/contact/')}" novalidate>
    <label>${L ? 'お名前' : 'Name'} <b>*</b><input type="text" name="name" maxlength="100" required autocomplete="name"></label>
    <label>${L ? 'メールアドレス' : 'Email'} <b>*</b><input type="email" name="email" maxlength="254" required autocomplete="email"></label>
    <label>${L ? 'ご用件' : 'Subject'}<select name="category">${cats.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
    <label>${L ? 'お問い合わせ内容' : 'Message'} <b>*</b><textarea name="message" minlength="10" maxlength="5000" required></textarea></label>
    <div class="contact-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
    <label class="contact-consent"><input type="checkbox" name="consent" required><span>${L ? `<a href="${href(lang, '/privacy/')}">プライバシーポリシー</a>に同意します。` : `I agree to the <a href="${href(lang, '/privacy/')}">privacy policy</a>.`}</span></label>
    <div class="cf-turnstile" data-sitekey="${esc(TURNSTILE_KEY)}" data-language="${L ? 'ja' : 'en'}" data-callback="dwTsOk" data-error-callback="dwTsErr" data-timeout-callback="dwTsErr"></div>
    <div><button class="btn btn-primary" type="submit">${L ? '送信する' : 'Send'}</button></div>
    <p class="contact-status" id="contact-status" role="status" aria-live="polite"></p>
    <p class="support-note">${L ? 'いただいた情報は、お返事のためだけに使用します。返信までお時間をいただく場合があります。' : 'Your details are used only to reply to you. Replies may take a little time.'}</p>
  </form>
</div></section>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
<script src="/assets/js/contact.js?v=${VER}"></script>`;
  page({
    lang, route: '/contact/', main, graph: [ORG, bc.json],
    title: L ? 'お問い合わせ' : 'Contact',
    desc: L ? 'Yu-ki Studio へのお問い合わせフォーム。コラボ・タイアップのご相談、ゲームへのご意見、不具合の報告を受け付けています。' : 'Contact Yu-ki Studio: collaboration ideas, feedback on the game and bug reports.',
  });
}

function buildPrivacy(lang) {
  const L = lang === 'ja', bc = crumbs(lang, [[T[lang].privacy, null]]);
  const body = L ? `
<p>Yu-ki Studio（以下「当サイト」）は、訪問者のプライバシーを尊重します。</p>
<h2>収集する情報</h2>
<p>当サイトは、現時点でアクセス解析ツールや広告配信サービスを使用しておらず、会員登録機能もありません。氏名やメールアドレスなどの個人情報を当サイトが収集することはありません。</p>
${FORM_ON ? `<h2>お問い合わせフォームで取得する情報</h2>
<p>お問い合わせフォームをご利用の場合に限り、入力いただいたお名前・メールアドレス・お問い合わせ内容を取得します。お返事とご用件の対応のためだけに使用し、法令に基づく場合を除いて第三者に提供しません。メールの送信にResend、スパム対策にCloudflare Turnstileを利用しており、これらのサービスに送信内容や接続情報が送られます。</p>
` : ''}<h2>ブラウザに保存される情報</h2>
<p>背景カラー（黒／白）の設定を、お使いのブラウザのローカルストレージに保存します。この情報はお使いの端末内にのみ保存され、サーバーには送信されません。</p>
<h2>外部サービス</h2>
<ul><li>フォントの表示にGoogle Fontsを利用しています。その際、お使いの端末のIPアドレス等がGoogleに送信されます。</li>
<li>当サイトのホスティング事業者が、サーバーの運用上アクセスログを記録する場合があります。</li>
<li>ゲームの体験版や、お問い合わせ先として外部サイトへのリンクがあります。リンク先でのデータの取り扱いは、各サイトのポリシーに従います。</li></ul>
<h2>今後の変更について</h2>
<p>将来、アクセス解析や広告配信を導入する場合は、使用するサービス、取得する情報、Cookieの利用目的、無効化の方法を本ページに明記したうえで導入します。</p>
<h2>お問い合わせ</h2>
<p>本ポリシーに関するお問い合わせは、<a ${contactAttrs(lang)}>お問い合わせ窓口</a>までご連絡ください。</p>
<p class="muted">最終更新日：${cfg.privacyUpdated}</p>` : `
<p>Yu-ki Studio ("this site") respects your privacy.</p>
<h2>Information we collect</h2>
<p>This site currently uses no analytics tools or advertising services and has no sign-up feature. We do not collect personal information such as your name or email address.</p>
${FORM_ON ? `<h2>Information collected through the contact form</h2>
<p>Only if you use the contact form, we receive the name, email address and message you enter. We use them solely to reply to you and handle your request, and we do not share them with third parties except where required by law. The form uses Resend to deliver the message and Cloudflare Turnstile to prevent spam; your input and connection data are sent to those services.</p>
` : ''}<h2>Information stored in your browser</h2>
<p>Your background color preference (dark / light) is saved in your browser's local storage. It stays on your device and is not sent to any server.</p>
<h2>External services</h2>
<ul><li>This site uses Google Fonts to display fonts. Your device's IP address and similar technical data are sent to Google when fonts are loaded.</li>
<li>The hosting provider may record access logs as part of operating the servers.</li>
<li>The site links to external pages, such as the game demo and the contact page. Those sites handle data according to their own policies.</li></ul>
<h2>Future changes</h2>
<p>If we introduce analytics or advertising in the future, we will state the services used, the information collected, the purpose of any cookies and how to opt out on this page before doing so.</p>
<h2>Contact</h2>
<p>For questions about this policy, please use the <a ${contactAttrs(lang)}>contact page</a>.</p>
<p class="muted">Last updated: ${cfg.privacyUpdated}</p>`;
  const main = `<section class="page-hero"><div class="container">${bc.nav}<h1 class="page-title">${T[lang].privacy}</h1></div></section>
<section class="section"><div class="container"><div class="prose">${body}</div></div></section>`;
  page({
    lang, route: '/privacy/', main, graph: [ORG, bc.json], lastmod: cfg.privacyUpdated,
    title: T[lang].privacy, desc: L ? 'Yu-ki Studio公式サイトのプライバシーポリシー。取得する情報、外部サービスの利用、今後の変更についてご案内します。' : 'Privacy policy of the Yu-ki Studio official website.',
  });
}

/* ------------------------------------------------------------ feeds & files */
function buildFeed(lang) {
  const items = postsOf(lang).slice(0, 20).map((p) => `<item><title>${esc(p.title)}</title><link>${abs(lang, `/blog/${p.slug}/`)}</link><guid>${abs(lang, `/blog/${p.slug}/`)}</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('\n');
  write(path.join(prefix(lang), 'feed.xml').replace(/^[\\/]/, ''), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Yu-ki Studio</title><link>${abs(lang, '/')}</link><description>${esc(T[lang].siteDesc)}</description><language>${lang}</language>
${items}
</channel></rss>
`);
}
function buildSitemap() {
  const urls = REGISTRY.map((r) => {
    const alt = r.alts.length === 2
      ? LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${abs(l, r.route)}"/>`).join('') +
        `<xhtml:link rel="alternate" hreflang="x-default" href="${abs('en', r.route)}"/>` : '';
    return `<url><loc>${abs(r.lang, r.route)}</loc><lastmod>${r.lastmod}</lastmod>${alt}</url>`;
  }).join('\n');
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`);
}
function build404() {
  write('404.html', `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex"><title>404 | Yu-ki Studio</title><link rel="stylesheet" href="/assets/css/style.css?v=${VER}"></head>
<body><main class="container" style="padding:120px 24px;text-align:center">
<h1 class="page-title">404</h1><p class="page-lead" style="margin:0 auto 28px">ページが見つかりません。 / Page not found.</p>
<div class="hero-actions" style="justify-content:center"><a class="btn btn-primary" href="/">日本語トップへ</a><a class="btn btn-secondary" href="/en/">English top</a></div></main></body></html>
`);
}

/* --------------------------------------------------------------------- run */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyDir(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), (name) => HIDDEN_CARD_IMAGES.has(name)); // unreleased cards: no previews in the published site
copyDir(path.join(ROOT, 'static'), OUT); // files served from the site root (e.g. Search Console verification)

for (const lang of LANGS) {
  buildHome(lang); buildGames(lang); buildCards(lang); buildDecks(lang); buildSupport(lang); buildCollab(lang); if (SHOW_MANGA) buildMangaIndex(lang); buildBlogIndex(lang);
  buildAbout(lang); buildPrivacy(lang); buildFeed(lang); if (FORM_ON) buildContact(lang); if (lang === 'ja') buildDrawCalc(lang);
  for (const p of postsOf(lang)) buildPost(p);
  for (const s of MANGA) buildMangaSeries(lang, s);
}
// co-located files (images next to posts / manga)
const keep = (n) => /\.(md|json)$/i.test(n);
for (const p of POSTS) for (const l of LANGS) copyDir(p.dir, path.join(OUT, prefix(l), 'blog', p.slug), keep);
for (const s of MANGA) for (const l of LANGS) copyDir(s.dir, path.join(OUT, prefix(l), 'manga', s.slug), keep);

buildSitemap(); build404();
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/assets/css/*
  Cache-Control: public, max-age=31536000, immutable

/assets/js/*
  Cache-Control: public, max-age=31536000, immutable

/assets/images/*
  Cache-Control: public, max-age=86400
`);

/* ------------------------------------------------------------- link checker */
function walk(d, acc = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    e.isDirectory() ? walk(f, acc) : acc.push(f);
  }
  return acc;
}
let broken = 0, pages = 0;
for (const f of walk(OUT).filter((x) => x.endsWith('.html'))) {
  pages++;
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)(?:[#?][^"]*)?"/g)) {
    const u = decodeURIComponent(m[1]);
    const p = path.join(OUT, u);
    const ok = fs.existsSync(p) && (fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html')));
    if (!ok) { broken++; console.error(`  ✗ broken link in ${path.relative(OUT, f)}: ${u}`); }
  }
}
warn.forEach((w) => console.warn('  ! ' + w));
console.log(`✔ built ${pages} pages (${POSTS.length} post files, ${MANGA.length} manga series) -> ${path.relative(process.cwd(), OUT) || '.'}`);
console.log(`  base URL: ${BASE}${broken ? `\n  ✗ ${broken} broken internal link(s)` : '  | 0 broken internal links'}`);
if (broken) process.exit(1);
