# cors-proxy

外部リソース（画像等）へ CORS ヘッダーを付与し、2 段階キャッシュ（Cloudflare エッジ ＆ ブラウザ）によって Cloudflare Worker のリクエスト数消費を最小化して中継する汎用プロキシマイクロサービスです。

---

## 主な機能

1. **クエリパラメータによる任意 URL の動的中継**
   - リクエストの `?url=` クエリパラメータに対象リソースの完全な URL を渡すことで、任意のドメインのリソースを CORS ヘッダー付きで取得可能。
   - `?url=` が未指定の場合は `400 Bad Request`、取得失敗時は `500 Internal Server Error` を返却。

2. **環境変数による CORS 制御**
   - `wrangler.toml` の `ALLOWED_ORIGIN` で許可するオリジンを設定可能。
   - カンマ区切りによる**複数ドメイン指定**（例: `https://domain-a.com, https://domain-b.com`）および全許可（`*`）に対応。
   - リクエストの `Origin` ヘッダーを動的に判定し、`Vary: Origin` ヘッダーを付与してキャッシュを分離。
   - `OPTIONS`（プリフライト）リクエストには `204 No Content` で即座に応答。

3. **2 段階キャッシュによる Worker コスト削減**
   - **エッジキャッシュ（Cloudflare 側）**: `cf: { cacheEverything: true, cacheTtl: 86400 }` を指定し、オリジンサーバーへの負荷およびアクセス頻度を抑制。
   - **ブラウザキャッシュ（クライアント側）**: レスポンスに `Cache-Control: public, max-age=86400` を付与。2 回目以降のリクエストをブラウザ内完結（`200 from disk cache`）にすることで、**Worker の起動・リクエスト数カウントを削減**。

---

## 使い方 (Usage)

プロキシ URL の `?url=` パラメータに対象リソースの完全な URL をエンコード（`encodeURIComponent`）して渡します。

### URL 形式
`https://cors-proxy.onjmin.workers.dev/?url=<対象URL>`

---

### コード例

#### 1. JavaScript (`fetch` / Canvas / WebGL) で使用する場合

```javascript
const targetUrl = 'https://setomumcskin.ehoh.net/images/Koumakyou/sakuya_niso.png';
const proxyUrl = `https://cors-proxy.onjmin.workers.dev/?url=${encodeURIComponent(targetUrl)}`;

const response = await fetch(proxyUrl);
const blob = await response.blob();
const imageUrl = URL.createObjectURL(blob);
```

#### 2. HTML `<img>` タグで使用する場合

```html
<img src="https://cors-proxy.onjmin.workers.dev/?url=https%3A%2F%2Fsetomumcskin.ehoh.net%2Fimages%2FKoumakyou%2Fsakuya_niso.png" alt="proxy image" />
```

#### 3. CSS 背景画像で使用する場合

```css
.skin-preview {
  background-image: url("https://cors-proxy.onjmin.workers.dev/?url=https%3A%2F%2Fsetomumcskin.ehoh.net%2Fimages%2FKoumakyou%2Fsakuya_niso.png");
}
```

---

## ディレクトリ構成

```text
cors-proxy/
├── src/
│   └── index.js             # Worker ハンドラー本体
├── .gitignore
├── package.json
├── README.md
├── wrangler.toml            # Cloudflare Workers 設定ファイル
└── wrangler.toml.example    # 設定ファイルのサンプル
```

---

## セットアップ & 設定

### 1. 依存関係のインストール

```bash
pnpm install
```

### 2. `wrangler.toml` の準備

`wrangler.toml.example` をコピーして `wrangler.toml` を作成（または直接編集）し、必要に応じて `ALLOWED_ORIGIN` を設定します。

```toml
name = "cors-proxy"
main = "src/index.js"
compatibility_date = "2026-01-01"

[vars]
# 許容オリジン（単一ドメイン、カンマ区切りで複数指定、または '*'）
ALLOWED_ORIGIN = "https://your-domain.com, https://another-domain.com"
```

---

## ローカル開発

ローカル環境で Worker を起動・動作確認します。

```bash
pnpm start
# または
pnpm wrangler dev
```

---

## デプロイ手順

### 1. Cloudflare へのログイン（未ログインの場合）

```bash
pnpm wrangler login
```

### 2. デプロイの実行

```bash
pnpm run deploy
# または
pnpm wrangler deploy
```

---

## 動作仕様・処理フロー

```mermaid
sequenceDiagram
    autonumber
    actor Client as ブラウザ (Client)
    participant Edge as Cloudflare Edge (Worker / Cache)
    participant Origin as 任意ターゲットサーバー

    Client->>Edge: GET /?url=https%3A%2F%2F...
    alt targetUrl 未指定
        Edge-->>Client: 400 Bad Request ("Missing 'url' parameter")
    else targetUrl 指定あり
        alt Edge キャッシュヒットなし
            Edge->>Origin: fetch(targetUrl)
            alt 取得成功
                Origin-->>Edge: 画像データ (200 OK)
            else 取得失敗
                Edge-->>Client: 500 Internal Server Error ("Fetch failed")
            end
        end
        Edge-->>Client: Response (CORS Header + Cache-Control: max-age=86400)
    end
```
