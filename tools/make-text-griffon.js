// グリフォンのカード絵(dran/モンスター_グリフォン.jpeg)を、サイトの言葉の「文字」だけで描き直す。
//   - 元の絵は公開しない。文字(色の濃淡つき)に変換した結果だけを content/griffon-text.html に保存する。
//   - 切り抜きは tools/griffon-outline.json(手でなぞった外形)と、青い雲の除外で行う。
// 実行: node yuki-studio-site/tools/make-text-griffon.js [元の絵のパス]   (sharp が必要)
const fs = require('fs');
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) { sharp = require(path.join(__dirname, '..', '..', 'node_modules', 'sharp')); }

const SRC = process.argv[2] || path.join(__dirname, '..', '..', 'dran', 'モンスター_グリフォン.jpeg');
const OUT = path.join(__dirname, '..', 'content', 'griffon-text.html');
const OUTLINE = JSON.parse(fs.readFileSync(path.join(__dirname, 'griffon-outline.json'), 'utf8'));
const WORDS = 'DRAGONANDWIZARDSARCANAYUKISTUDIOGRIFFON';
const COLS = 170;
const SS = 6;                                   // 1文字あたりのサンプル数(縦横)

(async () => {
  const [W0, H0] = OUTLINE.size;
  const xs = OUTLINE.polygon.map((p) => p[0]), ys = OUTLINE.polygon.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const bw = x1 - x0, bh = y1 - y0;
  const ROWS = Math.round(COLS * (bh / bw) / 2);  // 等幅フォントの文字は、縦が横の約2倍
  const GW = COLS * SS, GH = ROWS * SS;

  // 外形の内側だけを白にしたマスクと、元の絵を、同じ大きさに切り出す
  const mkMask = () => {
    const pts = OUTLINE.polygon.map((p) => `${p[0]},${p[1]}`).join(' ');
    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W0}" height="${H0}"><rect width="100%" height="100%" fill="#000"/><polygon points="${pts}" fill="#fff"/></svg>`);
  };
  const region = { left: x0, top: y0, width: bw, height: bh };
  const mask = await sharp(mkMask()).extract(region).resize(GW, GH, { fit: 'fill' }).greyscale().raw().toBuffer();
  const img = await sharp(SRC).extract(region).resize(GW, GH, { fit: 'fill' }).removeAlpha().raw().toBuffer();

  // 1文字ぶんの平均(マスク内かつ、青い雲ではない画素だけ)
  const cells = [];
  const lums = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      let n = 0, rs = 0, gs = 0, bs = 0;
      for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) {
        const i = (r * SS + y) * GW + c * SS + x;
        if (mask[i] < 128) continue;
        const R = img[i * 3], G = img[i * 3 + 1], B = img[i * 3 + 2];
        const lum = 0.299 * R + 0.587 * G + 0.114 * B;
        if (B > R + 4 && lum < 165) continue;   // 青みがかった雲は、グリフォンではない
        n++; rs += R; gs += G; bs += B;
      }
      const cov = n / (SS * SS);
      if (cov < 0.4) { row.push(null); continue; }
      const R = rs / n, G = gs / n, B = bs / n;
      const lum = 0.299 * R + 0.587 * G + 0.114 * B;
      row.push({ lum, warm: R - B > 26 });
      lums.push(lum);
    }
    cells.push(row);
  }
  // 明るさを引き伸ばして、4段階に分ける
  lums.sort((a, b) => a - b);
  const lo = lums[Math.floor(lums.length * 0.04)], hi = lums[Math.floor(lums.length * 0.96)];
  const level = (l) => Math.max(0, Math.min(3, Math.floor(((l - lo) / (hi - lo)) * 4)));

  let k = 0;
  const lines = [];
  for (const row of cells) {
    let html = '', cur = '', buf = '';
    const flush = () => { if (buf) html += cur ? `<i class="${cur}">${buf}</i>` : buf; buf = ''; };
    for (const cell of row) {
      let cls = '', ch = ' ';
      if (cell) { cls = (cell.warm ? 'w' : 'c') + level(cell.lum); ch = WORDS[k++ % WORDS.length]; }
      if (cls !== cur) { flush(); cur = cls; }
      buf += ch;
    }
    flush();
    lines.push(html.replace(/(\s+)$/, ''));
  }
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  fs.writeFileSync(OUT, lines.join('\n') + '\n');
  console.log(`cols ${COLS} rows ${lines.length} -> ${OUT} (${Math.round(fs.statSync(OUT).size / 1024)} KB)`);
  // 確認用のプレーンテキスト
  console.log(lines.map((l) => l.replace(/<[^>]+>/g, '')).join('\n'));
})();
