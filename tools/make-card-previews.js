#!/usr/bin/env node
/**
 * 公式サイト用に、ゲームのカード画像を「縮小 + 透かし入り」にして assets/images/cards/ へ書き出す。
 * 元のフル解像度画像 (game/images/cards) は公開しない。
 *
 *   node tools/make-card-previews.js
 *
 * 画像変換にはこのPCに入っている Edge / Chrome を使います(追加インストール不要)。
 * 載せるカードを増やす時は NAMES にファイル名(拡張子なし)を足して再実行し、build.js の CARDS にも追加します。
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const NAMES = [
  'monster-griffon', 'monster-archangel', 'monster-red-dragon', 'monster-wizard', 'monster-king',
  'monster-black-cat', 'monster-swift-swordswoman', 'monster-stone-golem', 'monster-hydra',
  'monster-unicorn', 'item-thunder-strike', 'item-rune-sword',
  'situation-meadow', 'situation-storm-cliff', 'situation-wasteland', 'situation-seabed',
];
const WIDTH = 420;      // 公開用の幅(元は864px)。小さいほど転用されにくい
const QUALITY = 0.7;

const root = path.join(__dirname, '..');
const srcDir = path.resolve(root, '..', 'game', 'images', 'cards');
const outDir = path.join(root, 'assets', 'images', 'cards');
const browser = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => fs.existsSync(p));
if (!browser) { console.error('Edge / Chrome が見つかりません'); process.exit(1); }

const page = `<!doctype html><meta charset="utf-8"><body><script>
(async () => {
  const names = ${JSON.stringify(NAMES)}, W = ${WIDTH}, res = {};
  for (const n of names) {
    const img = new Image();
    img.src = '/img/' + n + '.jpg';
    try { await img.decode(); } catch (e) { continue; }
    const H = Math.round(img.naturalHeight * W / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, W, H);
    g.font = 'bold 11px Arial'; g.textAlign = 'center';
    const t = '(c) Yu-ki Studio', y = H * 0.655;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillText(t, W / 2 + 1, y + 1);
    g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(t, W / 2, y);
    res[n] = c.toDataURL('image/jpeg', ${QUALITY});
  }
  await fetch('/result', { method: 'POST', body: JSON.stringify(res) });
})();
</script>`;

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/result') {
    const chunks = [];
    req.on('data', (d) => chunks.push(d));
    req.on('end', () => { res.end('ok'); finish(JSON.parse(Buffer.concat(chunks).toString())); });
  } else if (req.url.startsWith('/img/')) {
    const f = path.join(srcDir, path.basename(req.url));
    if (fs.existsSync(f)) { res.setHeader('Content-Type', 'image/jpeg'); fs.createReadStream(f).pipe(res); }
    else { res.statusCode = 404; res.end(); }
  } else { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(page); }
});

let edge;
function finish(result) {
  fs.mkdirSync(outDir, { recursive: true });
  for (const n of NAMES) {
    if (!result[n]) { console.warn('not found:', n); continue; }
    const buf = Buffer.from(result[n].split(',')[1], 'base64');
    fs.writeFileSync(path.join(outDir, n + '.jpg'), buf);
    console.log(n.padEnd(28), Math.round(buf.length / 1024) + ' KB');
  }
  try { edge.kill(); } catch (e) { /* ignore */ }
  server.close();
  process.exit(0);
}

server.listen(0, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  const profile = path.join(require('os').tmpdir(), 'cardprev-profile-' + process.pid);
  edge = spawn(browser, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, url], { stdio: 'ignore' });
  setTimeout(() => { console.error('タイムアウトしました'); try { edge.kill(); } catch (e) { /* ignore */ } process.exit(1); }, 90000);
});
