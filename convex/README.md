# Welcome to your Convex functions directory!

Write your Convex functions here.
See https://docs.convex.dev/functions for more.

# BehaviorTrace Convex Backend

This backend powers **BehaviorTrace**, a behavior tracking system that connects inputs (behaviors) to outputs (outcomes) with scoring and weekly targets.

## Architecture

### Core Concepts

1. **Behaviors** - Actions you track (e.g., "Gym sessions", "Reading hours")
   - Each has a unit (session, hour, etc.) and score-per-unit
   - Scoring allows weighting (e.g., 1 gym session = 10 points)

2. **Weekly Targets** - Versioned targets per behavior
   - Stored with effective date ranges
   - Preserves historical data (old weeks don't change)
   - Weekly % = (actual / target) × 100

3. **Logs** - What you actually did
   - Snapshots score at logging time
   - Indexed by date/week/month for fast queries

4. **Outcomes** - Monthly metrics you care about (weight, revenue, etc.)
   - Track directionality (up = good or down = good)

5. **Links** - Many-to-many between behaviors ↔ outcomes
   - Optional weight for importance

### Weekly % Calculation

For a given week:
- **Include** only behaviors with an active target that week
- **Exclude** behaviors without targets from % calculation
- **Points-based overall %**: `(sum of actual points) / (sum of target points) × 100`

Use the Convex CLI to push your functions to a deployment. See everything
the Convex CLI can do by running `npx convex -h` in your project root
directory. To learn more, launch the docs with `npx convex docs`.
