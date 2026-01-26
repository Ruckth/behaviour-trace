import { Link, createFileRoute } from '@tanstack/react-router';
import { Authenticated, Unauthenticated } from 'convex/react';
import { useAuth } from '@workos/authkit-tanstack-react-start/client';
import { getAuth, getSignInUrl, getSignUpUrl } from '@workos/authkit-tanstack-react-start';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery } from '@tanstack/react-query';
import { api } from '../../convex/_generated/api';
import { useState, Suspense } from 'react';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { PolarAngleAxis, PolarGrid, Radar, RadarChart } from 'recharts';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { User } from '@workos/authkit-tanstack-react-start';

export const Route = createFileRoute('/')({
  component: Home,
  loader: async () => {
    const { user } = await getAuth();
    const signInUrl = await getSignInUrl();
    const signUpUrl = await getSignUpUrl();

    return { user, signInUrl, signUpUrl };
  },
});

function Home() {
  const { user, signInUrl, signUpUrl } = Route.useLoaderData();
  return <HomeContent user={user} signInUrl={signInUrl} signUpUrl={signUpUrl} />;
}

function HomeContent({ user, signInUrl, signUpUrl }: { user: User | null; signInUrl: string; signUpUrl: string }) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-semibold text-lg">BehaviorTrace</span>
          {user && <UserMenu user={user} />}
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4">
        <Authenticated>
          <AuthenticatedHome />
        </Authenticated>
        <Unauthenticated>
          <SignInForm signInUrl={signInUrl} signUpUrl={signUpUrl} />
        </Unauthenticated>
      </main>
    </div>
  );
}

function SignInForm({ signInUrl, signUpUrl }: { signInUrl: string; signUpUrl: string }) {
  return (
    <div className="py-20 flex flex-col items-center">
      <h1 className="text-3xl font-bold mb-2">BehaviorTrace</h1>
      <p className="text-muted mb-10">Track behaviors. See results.</p>

      <div className="w-full max-w-xs space-y-3">
        <a href={signInUrl} className="block">
          <button className="w-full h-11 bg-foreground text-background rounded-full font-medium hover:opacity-90 transition-opacity">
            Sign in
          </button>
        </a>
        <a href={signUpUrl} className="block">
          <button className="w-full h-11 border rounded-full font-medium hover:bg-foreground/5 transition-colors">
            Create account
          </button>
        </a>
      </div>
    </div>
  );
}

function AuthenticatedHome() {
  return (
    <div className="py-6">
      {/* Navigation */}
      <nav className="space-y-1 mb-6">
        <NavLink to="/log" label="Log" description="Track your daily behaviors" />
        <NavLink to="/behaviors" label="Behaviors" description="Manage what you track" />
      </nav>

      {/* Progress Section */}
      <Suspense fallback={<ProgressSkeleton />}>
        <ProgressSection />
      </Suspense>
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div className="border-t pt-6">
      <div className="h-4 w-24 bg-muted rounded mb-4" />
      <div className="h-64 bg-muted/50 rounded-lg animate-pulse" />
    </div>
  );
}

type Period = 'day' | 'week' | 'month';

const periodCounts: Record<Period, number> = {
  day: 7,
  week: 4,
  month: 1,
};

// Chart colors
const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

function ProgressSection() {
  const [period, setPeriod] = useState<Period>('month');

  const { data: stats } = useSuspenseQuery(
    convexQuery(api.behaviorLogs.getStats, {
      period,
      count: periodCounts[period],
    }),
  );

  const { behaviors } = stats;

  if (behaviors.length === 0) {
    return null;
  }

  // Build radar chart data
  const maxPoints = Math.max(...behaviors.map((b) => b.totalPoints), 1);
  const radarData = behaviors.map((behavior, index) => ({
    behavior: behavior.name,
    points: behavior.totalPoints,
    // Normalize to percentage for better visualization
    normalized: Math.round((behavior.totalPoints / maxPoints) * 100),
    fill: COLORS[index % COLORS.length],
  }));

  // Build chart config
  const chartConfig: ChartConfig = {
    normalized: {
      label: 'Score',
      color: 'hsl(var(--chart-1))',
    },
  };

  const overallTotal = behaviors.reduce((sum, b) => sum + b.totalPoints, 0);

  return (
    <div className="border-t pt-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm text-muted-foreground">Progress</h2>
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger className="w-24 h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="day">7 Days</SelectItem>
            <SelectItem value="week">4 Weeks</SelectItem>
            <SelectItem value="month">Month</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Total Points */}
      <div className="text-center mb-4">
        <div className="text-3xl font-bold">{overallTotal}</div>
        <div className="text-sm text-muted-foreground">total points</div>
      </div>

      {/* Radar Chart */}
      {behaviors.length >= 3 ? (
        <ChartContainer config={chartConfig} className="h-64 w-full">
          <RadarChart data={radarData}>
            <PolarGrid gridType="polygon" />
            <PolarAngleAxis
              dataKey="behavior"
              tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name, item) => (
                    <span>{item.payload.points} pts</span>
                  )}
                />
              }
            />
            <Radar
              dataKey="normalized"
              fill="hsl(var(--chart-1))"
              fillOpacity={0.3}
              stroke="hsl(var(--chart-1))"
              strokeWidth={2}
            />
          </RadarChart>
        </ChartContainer>
      ) : (
        // Fallback for less than 3 behaviors - show bar breakdown
        <div className="space-y-3">
          {behaviors.map((behavior, index) => {
            const percentage = overallTotal > 0
              ? Math.round((behavior.totalPoints / overallTotal) * 100)
              : 0;

            return (
              <div key={behavior._id} className="flex items-center gap-3">
                <div
                  className="w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-medium truncate text-sm">{behavior.name}</span>
                    <span className="text-sm text-muted-foreground ml-2">
                      {behavior.totalPoints} pts
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: COLORS[index % COLORS.length],
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Behavior Legend */}
      {behaviors.length >= 3 && (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 justify-center">
          {behaviors.map((behavior, index) => (
            <div key={behavior._id} className="flex items-center gap-1.5 text-sm">
              <div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <span className="text-muted-foreground">{behavior.name}</span>
              <span className="font-medium">{behavior.totalPoints}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NavLink({ to, label, description }: { to: string; label: string; description: string }) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between p-4 -mx-4 hover:bg-foreground/5 transition-colors rounded-lg"
    >
      <div>
        <div className="font-medium">{label}</div>
        <div className="text-sm text-muted">{description}</div>
      </div>
      <svg className="w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
}

function UserMenu({ user }: { user: User }) {
  const { signOut } = useAuth();

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-muted hidden sm:block">{user.email}</span>
      <button
        onClick={() => signOut()}
        className="text-sm text-muted hover:text-foreground transition-colors"
      >
        Sign out
      </button>
    </div>
  );
}
