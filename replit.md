# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### AI Image Classifier (`artifacts/ai-image-classifier`)
- React + Vite frontend at `/`
- Live webcam capture + TensorFlow.js MobileNet v2 image classification
- Test-time augmentation ensemble (full + center crop + horizontal flip, averaged) for higher top-1 accuracy
- Saves classified images to PostgreSQL via backend API
- Pages: `/` Classifier, `/database` full record list + object frequency stats, `/about`, `/how-it-works`, `/contact`, `/sign-in`

### API Server (`artifacts/api-server`)
- Express 5 backend at `/api`
- Routes: `GET /api/healthz`, `POST /api/save`, `GET /api/classifications` (supports `limit` + `offset`), `GET /api/classifications/frequency` (per-label counts, avg confidence, last seen)
- `lib/db/src/schema/classifications.ts` — `classificationsTable` (id, image, prediction, confidence, createdAt)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
