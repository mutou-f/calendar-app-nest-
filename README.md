# Calendar App

個人用カレンダー (Next.js + NestJS + Prisma + PostgreSQL).

## スタック
- `apps/web` — Next.js 15 (App Router) + TailwindCSS
- `apps/api` — NestJS 10 + Prisma
- `packages/database` — Prisma スキーマ & クライアント
- PostgreSQL (docker-compose)

## 機能
- 月 / 週 / 日ビュー
- イベントのCRUD（終日・時間指定）
- 繰り返し (rrule: DAILY/WEEKLY/MONTHLY/YEARLY, 終了日指定可)
- 複数リマインダー（サーバー側cronで1分おきに判定しログ出力）
- 複数カレンダー（色分け、既定カレンダー設定）

## セットアップ

```bash
cp .env.example .env
docker compose up -d postgres
npm install
npm run db:generate
npm run db:migrate      # 初回は migration name 入力
npm -w @calendar-app/database run seed  # 既定カレンダー作成
```

## 起動

```bash
# ターミナル1
npm run dev:api         # http://localhost:3001/api

# ターミナル2
npm run dev:web         # http://localhost:3000
```

## スクリプト
- `npm run db:studio` — Prisma Studio
- `npm run build` — 全ビルド
