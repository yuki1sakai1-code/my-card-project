// グリフォンのシルエット(tools/griffon-silhouette.svg)を、サイトの言葉で埋めた「文字のグリフォン」に変換する。
// 出力: content/griffon-text.txt (build.js がトップページのマーキーに埋め込む)
// 実行: node tools/make-text-griffon.js   (リポジトリのルート or yuki-studio-site で。sharp が必要)
const fs = require('fs');
const path = require('path');
let sharp;
try { sharp = require('sharp'); } catch (e) { sharp = require(path.join(__dirname, '..', '..', 'node_modules', 'sharp')); }

const COLS = 190;          // 横の文字数
const ROWS = 60;           // 縦の行数(等幅フォントの縦横比 ≒ 2:1 を想定)
const WORDS = 'DRAGON AND WIZARDS ARCANA  YU-KI STUDIO  GRIFFON  ';
const SVG = path.join(__dirname, 'griffon-silhouette.svg');
const OUT = path.join(__dirname, '..', 'content', 'griffon-text.txt');

(async () => {
  // 左向き(右から飛んでくる向き)にするため、左右反転して白黒画像にする
  const SS = 8; // 1文字あたりのサンプル数(縦横)
  const W = COLS * SS, H = ROWS * SS;
  const { data } = await sharp(SVG).resize(W, H, { fit: 'fill' }).flop().greyscale().raw().toBuffer({ resolveWithObject: true });
  let k = 0, out = [];
  for (let r = 0; r < ROWS; r++) {
    let line = '';
    for (let c = 0; c < COLS; c++) {
      let sum = 0;
      for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) sum += data[(r * SS + y) * W + c * SS + x];
      const cov = sum / (SS * SS * 255);
      if (cov >= 0.62) { line += WORDS[k % WORDS.length] === ' ' ? '·' : WORDS[k % WORDS.length]; k++; }
      else if (cov >= 0.3) line += '·';
      else line += ' ';
    }
    out.push(line.replace(/\s+$/, ''));
  }
  // 上下の空行を削る
  while (out.length && !out[0].trim()) out.shift();
  while (out.length && !out[out.length - 1].trim()) out.pop();
  fs.writeFileSync(OUT, out.join('\n') + '\n');
  console.log(out.join('\n'));
  console.log('\nlines:', out.length, 'max width:', Math.max(...out.map((l) => l.length)));
})();
