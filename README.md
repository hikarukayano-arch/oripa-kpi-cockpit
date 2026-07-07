# オリパを再構成 — KPI コックピット

AIスクール 3〜4ヶ月目の課題として作っている、オリパ（トレカのランダムパック）を
再構成するための業務コックピット。

- **3ヶ月目**: 画面の見た目を仕上げる（`Next.js 16` + `shadcn/ui` + `Tailwind v4`）
- **4ヶ月目**（このリリース）: 画面に **記憶** を持たせて Vercel に公開する

## データの保存戦略

「どのデータを、どこに、なぜ保存したか」を明確にするために、3層に分けました。

| データ | 保存先 | 理由 |
| --- | --- | --- |
| ユーザーが編集する「作業中の構成」<br>（パラメータ／賞行ポリシー／指名カード／調整ルール／許容幅） | **Neon (Postgres)** | リロードや別端末で消えたら困る。ユーザーの意思が入るデータはコードに焼かない |
| マスタ（過去ロット履歴 `models` / プリセット `presets` / 等・スケールのラベル） | **リポジトリ（コード）** | 仕様の一部。AI が常に読める「紙」にしておくため。バージョン管理したい |
| UI の一時状態（絞り込み条件、CSVファイル名、選択中のロット等） | **なし（メモリのみ）** | 次回開いた時に引き継がなくても困らない |

DB のスキーマは [`sql/schema.sql`](./sql/schema.sql) にあります。
「1つの構成 : n個の賞行 / 指名カード / ルール」を正規化した形で保存しています。

## ローカル開発

### 1. 依存を入れる

```bash
npm install
```

### 2. Neon（DB）を用意する

以下いずれかの方法で Postgres 互換の DB を用意して、その接続 URL を控えます。

- Vercel Dashboard → Storage → Marketplace → **Neon** を追加
  （後で Vercel にデプロイする場合、これがそのまま本番接続にも使われる）
- または https://neon.tech で直接プロジェクトを作成

### 3. 接続情報を `.env.local` に書く

プロジェクト直下に `.env.local` を作成:

```bash
# .env.local
DATABASE_URL="postgres://<user>:<password>@<host>/<db>?sslmode=require"
```

`.env*` は `.gitignore` 済みなのでコミットされません。

### 4. スキーマを流す

`sql/schema.sql` の中身を、Neon の SQL Editor（または `psql`）で実行します。

```bash
# psql を使う場合
psql "$env:DATABASE_URL" -f sql/schema.sql
```

### 5. 開発サーバー起動

```bash
npm run dev
```

http://localhost:3000 を開き、
- 何か値を編集 → サイドバー下部が「保存済み」になれば OK
- **リロードしても値が保持されている** ことを確認

## Vercel へのデプロイ

Vercel Dashboard で GitHub リポジトリをインポートするだけで完了します。

- Neon を Vercel の Storage 経由で追加していれば、`DATABASE_URL` は自動で
  Environment Variables に入るのでコピー不要
- 手動追加した場合は Project → Settings → Environment Variables に
  `DATABASE_URL` を登録

## ディレクトリ構成

```
src/
├── app/
│   ├── page.tsx            # Server Component: DBから読み込み → クライアントに渡す
│   ├── cockpit-client.tsx  # Client Component: 実際のUIと自動保存
│   ├── actions.ts          # Server Actions（保存）
│   ├── layout.tsx
│   └── globals.css
├── components/ui/          # shadcn/ui コンポーネント
└── lib/
    ├── db.ts               # Neon クライアント
    ├── config-repo.ts      # 構成のCRUD
    └── oripa-generator.ts  # マスタ・デフォルト値・型定義
sql/
└── schema.sql              # DB スキーマ
```

## 参考

- [図解ページ（3ヶ月目提出物）](https://diagram-oripa-refresher.surge.sh/)
