# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development (runs frontend + backend in parallel)
npm run dev

# Run only frontend (Vite/TanStack Start)
npm run dev:frontend

# Run only backend (Convex)
npm run dev:backend

# Build for production
npm run build

# Lint (TypeScript + ESLint)
npm run lint

# Format code
npm run format
```

## Architecture

This is a **BehaviorTrace** app - a gamified behavior tracking system that links inputs (behaviors) to outputs (outcomes) with scoring and weekly targets.

### Tech Stack
- **Backend**: Convex (serverless database + functions)
- **Frontend**: TanStack Start (React with file-based routing)
- **Auth**: WorkOS AuthKit
- **Styling**: Tailwind CSS v4
- **State**: TanStack Query with @convex-dev/react-query

### Key Patterns

**Convex Functions** (`convex/`):
- All data is user-scoped via `userId: v.id("users")`
- Get current user in functions: `ctx.auth.getUserIdentity()` returns WorkOS identity
- User lookup: query `users` table by `workosUserId` from identity's `subject` field
- Use indexes for queries (e.g., `by_userId`, `by_userId_weekKey`)

**File-Based Routing** (`src/routes/`):
- `_authenticated.tsx` wraps protected routes - children in `_authenticated/` require auth
- Route loaders use `getAuth()` from `@workos/authkit-tanstack-react-start`
- Components use `useAuth()` from `@workos/authkit-tanstack-react-start/client`

**Data Fetching**:
```typescript
// Queries
const { data } = useSuspenseQuery(convexQuery(api.myFunctions.listBehaviors));

// Mutations
const createBehavior = useMutation(api.myFunctions.createBehavior);
```

### Data Model

Core tables in `convex/schema.ts`:
- `users` - User profiles (linked to WorkOS via `workosUserId`)
- `behaviors` - Trackable actions with scoring (`scorePerUnit`)
- `behaviorTargets` - Weekly targets with version history (ISO week keys like "2026-W03")
- `behaviorLogs` - Daily logs with date/week/month keys for aggregation
- `outcomes` - Monthly metrics with direction (up/down is better)
- `outcomeValues` - Monthly outcome measurements
- `behaviorOutcomeLinks` - Many-to-many between behaviors and outcomes

**Weekly % Calculation**: Points-based - `(sum of actual points) / (sum of target points) × 100`. Only includes behaviors with active targets for that week.

### Path Aliases
- `@/*` and `~/*` both map to `./src/*`
