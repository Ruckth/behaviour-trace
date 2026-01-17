# BehaviorTrace - Project Documentation

## Project Purpose & Overview

BehaviorTrace is a gamified behavior tracking application that helps users track their daily behaviors and verify if they actually help reach their goals. The core value proposition is linking behaviors (inputs) to actual results (outputs), enabling users to see which behaviors truly contribute to their success.

### Core Features

1. **Manage Behaviors**
   - Add, change, or remove behaviors
   - Assign scores to each behavior
   - Configure tracking frequency (daily or weekly)

2. **Log Behaviors**
   - Record completed behaviors each day
   - Log scores for each action
   - View accumulated points and progress

3. **Weekly Check-in**
   - Review progress each week
   - Compare current week vs previous week
   - View charts and statistics

4. **Monthly Results**
   - Track real outcomes each month
   - Evaluate if behaviors led to actual results
   - Identify what actually worked

5. **Compare Input & Output**
   - Link behaviors to results
   - Identify which behaviors actually help
   - Make data-driven decisions about what to continue

## Tech Stack

- **Backend**: [Convex](https://convex.dev/) - Serverless database, real-time queries, and serverless functions
- **Frontend**: [TanStack Start](https://tanstack.com/start) - Full-stack React framework with file-based routing
- **Authentication**: [WorkOS AuthKit](https://authkit.com/) - Authentication and user management
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS framework with dark mode support
- **Language**: TypeScript - Type-safe development
- **State Management**: 
  - [TanStack Query](https://tanstack.com/query) - Server state management
  - [@convex-dev/react-query](https://github.com/get-convex/convex-dev) - Convex integration with React Query

## Project Structure

```
behavior-trace/
├── convex/                    # Backend (Convex)
│   ├── schema.ts              # Database schema definitions
│   ├── myFunctions.ts         # Convex queries, mutations, and actions
│   ├── auth.config.ts         # WorkOS authentication configuration
│   └── _generated/            # Auto-generated Convex types and API
├── src/
│   ├── routes/                # File-based routing (TanStack Router)
│   │   ├── __root.tsx         # Root route with layout
│   │   ├── index.tsx          # Home page
│   │   ├── _authenticated.tsx # Route protection wrapper
│   │   ├── _authenticated/    # Protected routes (require auth)
│   │   └── callback.tsx        # OAuth callback handler
│   ├── router.tsx             # Router setup with Convex and AuthKit
│   ├── app.css                # Global styles
│   └── start.ts               # Application entry point
├── public/                    # Static assets
└── package.json               # Dependencies and scripts
```

### Key Directories

- **`convex/`** - Contains all backend logic:
  - Schema definitions using Convex validators
  - Queries (read operations)
  - Mutations (write operations)
  - Actions (external API calls, complex operations)
  - Auth configuration for WorkOS JWT validation

- **`src/routes/`** - File-based routing:
  - Routes are defined by file structure
  - `_authenticated.tsx` creates a route group requiring authentication
  - Routes in `_authenticated/` are automatically protected
  - Each route file exports a `Route` object with loader, component, etc.

## Data Models (Schema Design)

The application will need the following data structures:

### Behaviors
User-defined behaviors to track:
- `_id`: Convex document ID
- `userId`: User identifier (from WorkOS auth)
- `name`: Behavior name (e.g., "Exercise 30 minutes")
- `score`: Points awarded for completing this behavior
- `frequency`: "daily" | "weekly"
- `createdAt`: Timestamp
- `isActive`: Boolean (for soft deletion)

### Behavior Logs
Daily/weekly records of completed behaviors:
- `_id`: Convex document ID
- `userId`: User identifier
- `behaviorId`: Reference to behavior
- `date`: Date of completion (ISO string or timestamp)
- `score`: Points earned (may differ from behavior default)
- `notes`: Optional notes about the completion
- `createdAt`: Timestamp

### Weekly Check-ins
Aggregated weekly progress data:
- `_id`: Convex document ID
- `userId`: User identifier
- `weekStart`: Start date of the week (ISO string)
- `behaviorsCompleted`: Number of behaviors completed
- `totalPoints`: Total points earned for the week
- `behaviors`: Array of behavior IDs completed
- `createdAt`: Timestamp

### Monthly Results
Real-world outcomes tracked monthly:
- `_id`: Convex document ID
- `userId`: User identifier
- `month`: Month identifier (YYYY-MM format)
- `outcomeMetrics`: Object with various outcome measurements
  - Example: `{ weight: 75, energy: 8, mood: 7 }`
- `linkedBehaviors`: Array of behavior IDs that may have contributed
- `notes`: User notes about the month's results
- `createdAt`: Timestamp

### Goals
User-defined goals with target behaviors and metrics:
- `_id`: Convex document ID
- `userId`: User identifier
- `name`: Goal name (e.g., "Lose 10 pounds")
- `targetBehaviors`: Array of behavior IDs
- `resultMetrics`: Object defining what to measure
  - Example: `{ targetWeight: 70, targetDate: "2025-06-01" }`
- `createdAt`: Timestamp
- `isActive`: Boolean

## Key Files & Their Purposes

### Backend Files

**`convex/schema.ts`**
- Defines database schema using Convex validators
- Provides TypeScript types for all tables
- Currently contains example "numbers" table (needs to be replaced)

**`convex/myFunctions.ts`**
- Contains all Convex functions:
  - **Queries**: Read data (e.g., `listBehaviors`, `getWeeklyCheckIn`)
  - **Mutations**: Write data (e.g., `createBehavior`, `logBehavior`)
  - **Actions**: External APIs or complex operations
- All functions should check authentication via `ctx.auth.getUserIdentity()`
- Currently contains example functions (needs to be replaced)

**`convex/auth.config.ts`**
- Configures WorkOS JWT validation
- Sets up custom JWT providers for WorkOS SSO and User Management
- Uses RS256 algorithm with JWKS endpoint

### Frontend Files

**`src/router.tsx`**
- Sets up TanStack Router with Convex integration
- Configures ConvexQueryClient and React Query
- Integrates WorkOS AuthKit with Convex authentication
- Provides `useAuthFromWorkOS` hook for Convex auth

**`src/routes/__root.tsx`**
- Root route component with HTML structure
- Handles SSR authentication token setup
- Provides layout wrapper for all routes

**`src/routes/_authenticated.tsx`**
- Route protection wrapper
- Loader checks authentication via `getAuth()`
- Redirects to sign-in if not authenticated
- All child routes in `_authenticated/` are protected

**`src/routes/index.tsx`**
- Home page route
- Currently shows template content (needs to be replaced)
- Demonstrates authentication flow and Convex data fetching

## Development Conventions

### Convex Functions

**Queries** - Read-only operations:
```typescript
export const listBehaviors = query({
  handler: async (ctx) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) throw new ConvexError("Not authenticated");
    
    return await ctx.db
      .query("behaviors")
      .withIndex("by_user", (q) => q.eq("userId", user.subject))
      .collect();
  },
});
```

**Mutations** - Write operations:
```typescript
export const createBehavior = mutation({
  args: {
    name: v.string(),
    score: v.number(),
    frequency: v.union(v.literal("daily"), v.literal("weekly")),
  },
  handler: async (ctx, args) => {
    const user = await ctx.auth.getUserIdentity();
    if (!user) throw new ConvexError("Not authenticated");
    
    return await ctx.db.insert("behaviors", {
      userId: user.subject,
      ...args,
      isActive: true,
      createdAt: Date.now(),
    });
  },
});
```

**Actions** - External APIs or complex operations:
```typescript
export const syncExternalData = action({
  args: { /* ... */ },
  handler: async (ctx, args) => {
    // Can call external APIs
    // Can run queries/mutations via ctx.runQuery/ctx.runMutation
  },
});
```

### File-Based Routing

Routes are defined by file structure in `src/routes/`:
- `index.tsx` → `/`
- `_authenticated/behaviors.tsx` → `/behaviors` (protected)
- `_authenticated/logs.tsx` → `/logs` (protected)

Each route file exports:
```typescript
export const Route = createFileRoute('/path')({
  loader: async () => {
    // Server-side data fetching
    // Can use getAuth() for authentication
  },
  component: MyComponent,
});
```

### Authentication

**In Route Loaders** (server-side):
```typescript
import { getAuth } from '@workos/authkit-tanstack-react-start';

loader: async () => {
  const { user } = await getAuth();
  if (!user) throw redirect({ to: '/sign-in' });
  // ...
}
```

**In Components** (client-side):
```typescript
import { useAuth } from '@workos/authkit-tanstack-react-start/client';

function MyComponent() {
  const { user, loading } = useAuth();
  // ...
}
```

### Data Fetching

Use Convex React Query integration:
```typescript
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery } from '@tanstack/react-query';
import { api } from '../../convex/_generated/api';

function MyComponent() {
  const { data } = useSuspenseQuery(
    convexQuery(api.myFunctions.listBehaviors)
  );
  // ...
}
```

For mutations:
```typescript
import { useMutation } from 'convex/react';

function MyComponent() {
  const createBehavior = useMutation(api.myFunctions.createBehavior);
  
  const handleCreate = () => {
    createBehavior({ name: "Exercise", score: 10, frequency: "daily" });
  };
}
```

### Styling

- Use Tailwind CSS utility classes
- Support dark mode (classes automatically adapt)
- Follow existing patterns for consistency
- Use semantic HTML with Tailwind for accessibility

## Current State

The project is currently a template with example code:

- **Schema**: Contains example "numbers" table that needs to be replaced with BehaviorTrace data models
- **Functions**: Contains example `listNumbers`, `addNumber`, and `myAction` functions
- **Routes**: Home page shows template content with example number tracking
- **Authentication**: Fully configured and working with WorkOS
- **Infrastructure**: All setup complete (Convex, TanStack Start, AuthKit, Tailwind)

### What Needs to Be Built

1. **Update Schema** (`convex/schema.ts`):
   - Replace "numbers" table with behaviors, logs, checkIns, results, goals tables

2. **Create Convex Functions** (`convex/myFunctions.ts`):
   - Behavior CRUD operations
   - Logging functions
   - Weekly/monthly aggregation queries
   - Result tracking functions
   - Correlation analysis queries

3. **Create Routes**:
   - `/behaviors` - Manage behaviors
   - `/log` - Daily logging interface
   - `/weekly` - Weekly check-in view
   - `/monthly` - Monthly results view
   - `/insights` - Input/output comparison

4. **Build UI Components**:
   - Behavior management forms
   - Daily logging interface
   - Progress charts and visualizations
   - Weekly/monthly comparison views
   - Gamification elements (points, badges, streaks)

## Implementation Notes

### User Scoping
- All data must be user-scoped
- Always filter by `userId` from `ctx.auth.getUserIdentity()`
- Never expose other users' data
- Use Convex indexes for efficient user-scoped queries

### Tracking Frequency
- Behaviors can be tracked daily or weekly
- Daily behaviors: one log per day
- Weekly behaviors: one log per week
- Handle date/week calculations correctly

### Scoring System
- Each behavior has a base score
- Users can override score when logging
- Points accumulate for gamification
- Track streaks and achievements

### Aggregation
- Weekly check-ins aggregate daily logs for the week
- Monthly results aggregate weekly data
- Calculate statistics: completion rate, average score, trends

### Correlation Analysis
- Link behaviors to monthly results
- Identify which behaviors correlate with positive outcomes
- Provide insights on what's working
- Use statistical analysis where appropriate

### Data Relationships
- Behaviors → Logs (one-to-many)
- Logs → Weekly Check-ins (many-to-one aggregation)
- Weekly Check-ins → Monthly Results (many-to-one aggregation)
- Goals → Behaviors (many-to-many via targetBehaviors)
- Monthly Results → Behaviors (many-to-many via linkedBehaviors)

### Best Practices
- Always validate user authentication
- Use Convex validators for type safety
- Create indexes for common query patterns
- Handle edge cases (empty data, date boundaries)
- Provide loading and error states in UI
- Use optimistic updates for better UX
- Implement proper error handling
