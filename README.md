# Yu-ki Studio 公式サイト

日本語・英語の2言語、ゲーム / 漫画 / ブログを同等に見せるクリエイティブスタジオ型の公式サイトです。
**自分のPCで管理し、無料ホスティングに置くだけ**で公開できます（サーバー代 0円）。

- 追加インストール不要（Node.js だけ。このPCには導入済み）
- 記事・漫画ごとに**独立したURL**が作られるので、Google検索に載ります
- 日英は `hreflang`、`sitemap.xml`、構造化データ（JSON-LD）、OGP画像まで自動生成

## フォルダ構成

| 場所 | 役割 |
|---|---|
| `content/blog/<記事名>/ja.md`, `en.md` | ブログ記事（Markdown）。日英1ファイルずつ |
| `content/manga/<作品名>/series.json` + 画像 | 漫画シリーズ（下記参照） |
| `site.config.json` | 公開URL・お問い合わせ先・ゲームURL |
| `assets/` | CSS / JS / ロゴ / OGP画像 |
| `build.js` | サイト生成プログラム |
| `dist/` | **生成結果。これを公開先へアップロードする**（自動で作られるので編集しない） |
| `_old-v1/` | 旧・1ページ版（参考用に退避したもの） |

## 更新の流れ

```powershell
cd C:\Users\yukis\Downloads\my-card-project\yuki-studio-site
node build.js          # dist/ を再生成（リンク切れも自動チェックします）
```

ローカル確認：`python -m http.server 5602 --directory dist` を実行し、<http://localhost:5602/> を開く。

## ブログ記事を追加する

`content/blog/` に新しいフォルダを作り（フォルダ名がURLになります）、`ja.md` と `en.md` を置きます。

```markdown
---
title: 記事タイトル
description: 検索結果に出る説明文（80〜120文字目安）
date: 2026-12-20
category: game        # studio / game / manga のどれか
---

本文。## 見出し、- 箇条書き、**太字**、[リンク](/games/)、![画像の説明](cover.webp) が使えます。
```

- 片方の言語しか書かない場合は、その言語だけに公開されます（もう一方に自動で空ページは作られません）
- 画像は同じフォルダに置いて `![説明](ファイル名)` で参照
- 下書きにしたい時は `draft: true` を書く（公開されません）

## 漫画を追加する

`content/manga/<作品名>/` に画像と `series.json` を置きます。

```json
{
  "title": { "ja": "作品名", "en": "Title" },
  "description": { "ja": "あらすじ", "en": "Synopsis" },
  "genre": { "ja": "ファンタジー", "en": "Fantasy" },
  "cover": "cover.webp",
  "episodes": [
    { "id": "ep01", "title": { "ja": "第1話", "en": "Episode 1" }, "date": "2026-12-20",
      "pages": ["ep01-01.webp", "ep01-02.webp"] }
  ]
}
```

スマホで縦スクロールして読める形式で表示されます。**画像は `.webp` で幅 1000px 前後、1枚 300KB 以下**にすると速く、無断転載にも多少強くなります。

## 無料で公開する（Cloudflare Pages・ドラッグ&ドロップ）

> ゲーム本体（`card-game-simulator`）とは**別のプロジェクト**として作ります。ゲーム側は検索避け(noindex)設定のため、同じプロジェクトに混ぜるとこのサイトまで検索に載らなくなります。

1. <https://dash.cloudflare.com/> に無料登録 → **Workers & Pages** → **Create** → **Pages** → **Upload assets**
2. プロジェクト名を入力（例 `yu-ki-studio` → `https://yu-ki-studio.pages.dev`）。名前が使われていたら別名にする
3. `dist` フォルダをドラッグして Deploy
4. **実際のURLが決まったら** `site.config.json` の `baseUrl` をそのURLに書き換えて `node build.js` → もう一度 `dist` をアップロード（canonical・hreflang・sitemap が全て切り替わります）
5. 公開後、[Google Search Console](https://search.google.com/search-console/) にサイトを登録し、`<baseUrl>/sitemap.xml` を送信

## 公開前チェックリスト

- [ ] `site.config.json` の `baseUrl` を本番URLにした
- [ ] `contactUrl`（お問い合わせ先）が正しい
- [ ] ブログ3記事（`content/blog/`）を自分の言葉に直した ※初期記事は下書きです
- [ ] 漫画の画像を入れた（入れるまでは「準備中」カードが表示されます）
- [ ] 将来アクセス解析や広告を入れる時は `プライバシーポリシー` を更新する（`build.js` の `buildPrivacy`）

## 応援ページ（/support/）の設定

`content/support.json` を編集して `node build.js` を実行します。

- `ofuse` / `kofi` … 支援ページのURL。空のあいだは、ボタンが「準備中」と表示されます。
- `supporters` … 掲載を希望された方だけを `{ "name": "ニックネーム" }` の形で追加します。空のあいだは、募集中の表示になります。
- ページは `/support/`（日本語）と `/en/support/`（英語）、トップページの「応援」セクションにも同じ内容が出ます。

## お問い合わせフォーム（Cloudflare Pages Functions + Resend）

フォームは `functions/api/contact.js`（送信を受ける処理）と `/contact/`（`build.js` が生成）でできています。
`site.config.json` の `turnstileSiteKey` が空のあいだは、フォームのページもリンクも出ず、従来の外部の問い合わせ先のままです。

設定の手順（秘密のキーはコードに書かず、Cloudflare の管理画面に入れます）：

1. **Resend**（<https://resend.com/>）に無料登録し、API Key を作る。ドメインを持たないうちは、登録したメールアドレス宛てにだけ、`onboarding@resend.dev` から送れます（自分で受け取る用途なら、これで足ります）。
2. **Cloudflare Turnstile**（ダッシュボード → Turnstile）で、サイトを追加する。ホスト名は `yu-ki-studio.pages.dev`。**Site key**（公開用）と **Secret key**（秘密）ができる。
3. Cloudflare Pages のプロジェクト → **Settings → Variables and Secrets** に、次を追加する（Production）：
   - `RESEND_API_KEY`（Secret）… Resend の API Key
   - `TURNSTILE_SECRET`（Secret）… Turnstile の Secret key
   - `CONTACT_TO` … お問い合わせを受け取るメールアドレス
   - `CONTACT_FROM`（任意）… 独自ドメインを Resend に登録した場合の送信元。例：`Yu-ki Studio <contact@example.com>`
4. `site.config.json` の `turnstileSiteKey` に **Site key** を入れて push する（Site key は公開されても問題ありません）。
5. 再デプロイ後、`/contact/` から自分宛てに試し送信する。

ローカルでの見た目確認：`TURNSTILE_SITEKEY=1x00000000000000000000AA node build.js`（Turnstile のテスト用キー。`/api/contact` はローカルでは動きません）。確認後は、`node build.js` で元に戻します。
