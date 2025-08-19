## fetch-resource

公開サイトから HTML / CSS / JS / 画像 などを取得し、ローカルに保存してテスト環境を再現するための小さなツールです。Playwright（ヘッドレスブラウザ）を使って、実際にページを表示した状態の最終HTMLと、そのとき読み込まれたリソースを保存します。

### 想定フォルダ
- ワークスペース: このリポジトリのルート（任意の場所に配置可）
- 保存先: `./saved`
- 保存される構成: `saved/<ドメイン名>/…`（例: `saved/shosukedoi.com/index.html`）

---

## 事前準備（初回のみ）
1. Node.js と npm を用意
   - macOS なら Homebrew などでインストール可能です。
2. 依存関係のインストール
```bash
cd <このリポジトリのルート>
npm install
```
3. Playwright のブラウザ（Chromium）をインストール
```bash
cd <このリポジトリのルート>
npx --yes playwright install chromium
```

---

## 使い方（1ページの取得）


### 任意のサイトを取得（URLを指定）
```bash
cd <このリポジトリのルート>
node scripts/fetch_with_playwright.mjs https://example.com ./saved
# 保存先: ./saved/example.com
```

※ 現在のスクリプトは「指定した1つのURL」を表示し、そのページの読み込み中に発生した同一オリジンのリソース（CSS/JS/画像/フォント/APIレスポンスなど）を保存します。サイト内リンクを自動で辿る「クロール」は行いません。複数ページを取得したい場合は URL ごとにコマンドを実行するか、サイトマップ連続実行などを拡張してください。

---

## ローカルでの確認（任意）
ローカルサーバを立てて保存結果を確認できます。
```bash
cd ./saved/<ドメイン名>
python3 -m http.server 8080
# ブラウザで http://localhost:8080 を開く
```

---

## スクリプトの仕様（簡単に）
- ページを Chromium で表示し、`networkidle` になるまで待機してから最終HTMLを保存します。
- 読み込み中に取得された「同一オリジン」のリソースを保存します（外部CDNはデフォルトでは保存しません）。
- クエリ付きURLは、ファイル名にサフィックスを付けて衝突回避します。
- 目視確認用にフルページスクリーンショットも保存します（`screenshot.png`）。

---

## プロジェクト構成（主なファイル）
- `scripts/fetch_with_playwright.mjs`: Playwright でページを表示し、HTMLとリソースを保存するメインスクリプト
- `package.json`: 依存関係と npm スクリプト
- `saved/`: 取得結果の保存先（`saved/<ドメイン名>/…`）
# Fetch_Resource
