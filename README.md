# cors-proxy

外部画像へ CORS ヘッダーを付与し、2 段階キャッシュ（Cloudflare エッジ ＆ ブラウザ）によって Cloudflare Worker のリクエスト数消費を最小化して中継するプロキシマイクロサービスです。

---

## 主な機能

1. **環境変数による CORS 制御**
   - `wrangler.toml` の `ALLOWED_ORIGIN` で許可するオリジンを設定可能。
   - カンマ区切りによる**複数ドメイン指定**（例: `https://domain-a.com, https://domain-b.com`）および全許可（`*`）に対応。
   - リクエストの `Origin` ヘッダーを動的に判定し、`Vary: Origin` ヘッダーを付与してキャッシュを分離。
   - `OPTIONS`（プリフライト）リクエストには `204 No Content` で即座に応答。

2. **2 段階キャッシュによる Worker コスト削減**
   - **エッジキャッシュ（Cloudflare 側）**: `cf: { cacheEverything: true, cacheTtl: 86400 }` を指定し、オリジンサーバーへの負荷およびアクセス頻度を抑制。
   - **ブラウザキャッシュ（クライアント側）**: レスポンスに `Cache-Control: public, max-age=86400` を付与。2 回目以降のリクエストをブラウザ内完結（`200 from disk cache`）にすることで、**Worker の起動・リクエスト数カウントを削減**。

---

## ディレクトリ構成

```text
cors-proxy/
├── src/
│   └── index.js             # Worker ハンドラー本体
├── .gitignore
├── package.json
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

起動後、`http://localhost:8787` にアクセスして動的に CORS ヘッダーやキャッシュヘッダーが付与されているか検証できます。

---

## デプロイ手順

### 1. Cloudflare へのログイン（未ログインの場合）

```bash
pnpm wrangler login
```

ブラウザが開くので、デプロイ対象の Cloudflare アカウントで認証を完了させてください。

### 2. デプロイの実行

```bash
pnpm run deploy
# または
pnpm wrangler deploy
```

デプロイ成功時、ターミナルに発行された Worker の URL（例: `https://cors-proxy.<subdomain>.workers.dev`）が表示されます。

---

## 動作仕様・処理フロー

```mermaid
sequenceDiagram
    autonumber
    actor Client as ブラウザ (Client)
    participant Edge as Cloudflare Edge (Worker / Cache)
    participant Origin as 転送先サーバー

    Note over Client, Edge: 1回目のリクエスト
    Client->>Edge: GET /
    alt Edge キャッシュヒットなし
        Edge->>Origin: fetch(targetUrl)
        Origin-->>Edge: 画像データ
    end
    Edge-->>Client: Response (CORS Header + Cache-Control: max-age=86400)

    Note over Client, Edge: 2回目以降のリクエスト
    Client->>Client: ブラウザキャッシュ（200 from disk cache）
    Note over Client: Worker は呼び出されずカウント無効化
```
