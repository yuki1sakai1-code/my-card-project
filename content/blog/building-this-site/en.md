---
title: How I built a free, bilingual website for a one-person studio
description: A zero-hosting-cost static site, bilingual SEO setup (hreflang, sitemap, structured data) and how new posts get added.
date: 2026-12-13
category: studio
---

My goal for this site was simple: no running costs, Japanese and English from day one, and a structure search engines can understand. Here is how it works.

## Why a static site

Neither the blog nor the manga updates very often. A plain **static site** made of HTML files is cheaper, faster and harder to break than a CMS with a database and an admin panel. It can sit on free hosting such as Cloudflare Pages, so there is no server bill.

## Posts are written in Markdown

Posts live under `content/blog/` as Markdown files, one file per language. Running `node build.js` generates every HTML page automatically.

## Search engine setup

- **Every post and manga series gets its own URL**, because content hidden inside a pop-up can't be indexed properly
- Japanese and English pages are linked with `hreflang`
- `sitemap.xml` and `robots.txt` are generated automatically
- Posts carry structured data (JSON-LD)
- An OGP image is provided for social sharing

## The public URL can change later

The site starts on a free `pages.dev` address. When I get a custom domain, I change one URL in the config file and rebuild, and the canonical tags and sitemap all switch over.

## Publishing workflow

1. Add a Markdown post under `content/blog/`
2. Run `node build.js`
3. Upload the generated `dist` folder to the host

That's all it takes.
