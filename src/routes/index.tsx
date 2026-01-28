import { Link, createFileRoute, useRouterState } from '@tanstack/react-router';
import { Authenticated, Unauthenticated } from 'convex/react';
import { useAuth } from '@workos/authkit-tanstack-react-start/client';
import { getAuth, getSignInUrl, getSignUpUrl } from '@workos/authkit-tanstack-react-start';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../convex/_generated/api';
import { useState, Suspense } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ChartContainer } from '@/components/ui/chart';
import { RadialBarChart, RadialBar, PolarAngleAxis } from 'recharts';
import { format, startOfWeek, endOfWeek, subWeeks } from 'date-fns';
import type { User } from '@workos/authkit-tanstack-react-start';

export const Route = createFileRoute('/')({
  component: Home,
  loader: async ({ context }) => {
    const { user } = await getAuth();
    const signInUrl = await getSignInUrl();
    const signUpUrl = await getSignUpUrl();

    // Prefetch stats for current week and last week (for comparison)
    if (user) {
      const today = new Date();
      const currentWeekStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const currentWeekEnd = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const lastWeekDate = subWeeks(today, 1);
      const lastWeekStart = format(startOfWeek(lastWeekDate, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      const lastWeekEnd = format(endOfWeek(lastWeekDate, { weekStartsOn: 1 }), 'yyyy-MM-dd');

      context.queryClient.prefetchQuery(
        convexQuery(api.behaviorLogs.getStatsForDateRange, {
          startDate: currentWeekStart,
          endDate: currentWeekEnd,
        })
      );
      context.queryClient.prefetchQuery(
        convexQuery(api.behaviorLogs.getStatsForDateRange, {
          startDate: lastWeekStart,
          endDate: lastWeekEnd,
        })
      );
    }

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

      {/* Comparison Section */}
      <Suspense fallback={<ProgressSkeleton />}>
        <ComparisonSection />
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

// Chart colors - direct hex values for better compatibility
const COLORS = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#ef4444', // red
];

interface DateRange {
  from: Date;
  to: Date;
}

function DateRangePicker({
  dateRange,
  onDateRangeChange,
}: {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pendingRange, setPendingRange] = useState<{ from?: Date; to?: Date }>({
    from: dateRange.from,
    to: dateRange.to,
  });

  const formatRange = () => {
    return `${format(dateRange.from, 'MMM d')} - ${format(dateRange.to, 'MMM d, yyyy')}`;
  };

  const handleSave = () => {
    if (pendingRange.from && pendingRange.to) {
      onDateRangeChange({ from: pendingRange.from, to: pendingRange.to });
      setOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  };

  const canSave = pendingRange.from && pendingRange.to;

  return (
    <Popover
      open={open}
      onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (isOpen) {
          // Reset pending range when opening
          setPendingRange({ from: dateRange.from, to: dateRange.to });
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 text-xs gap-1 font-normal">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          {formatRange()}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="end" onKeyDown={handleKeyDown}>
        <Calendar
          mode="range"
          selected={pendingRange.from ? { from: pendingRange.from, to: pendingRange.to } : undefined}
          onSelect={(range) => {
            setPendingRange({ from: range?.from, to: range?.to });
          }}
          numberOfMonths={1}
          initialFocus
        />
        <div className="border-t p-3 flex justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            className="h-8 text-xs"
            onClick={handleSave}
            disabled={!canSave}
          >
            Save
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ProgressSection() {
  // Default to current week (Monday to Sunday)
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const today = new Date();
    return {
      from: startOfWeek(today, { weekStartsOn: 1 }),
      to: endOfWeek(today, { weekStartsOn: 1 }),
    };
  });

  const { data: stats } = useSuspenseQuery(
    convexQuery(api.behaviorLogs.getStatsForDateRange, {
      startDate: format(dateRange.from, 'yyyy-MM-dd'),
      endDate: format(dateRange.to, 'yyyy-MM-dd'),
    }),
  );

  const { behaviors } = stats;

  if (behaviors.length === 0) {
    return null;
  }

  const overallTotal = behaviors.reduce((sum, b) => sum + b.totalPoints, 0);
  const overallTargetTotal = behaviors.reduce((sum, b) => sum + b.targetPoints, 0);
  const overallPercentage = overallTargetTotal > 0 ? Math.round((overallTotal / overallTargetTotal) * 100) : 0;

  return (
    <div className="border-t pt-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm text-muted-foreground">Progress</h2>
        <DateRangePicker dateRange={dateRange} onDateRangeChange={setDateRange} />
      </div>

      {/* Total Points */}
      <div className="text-center mb-6">
        <div className="text-3xl font-bold">
          {overallTargetTotal > 0 ? `${overallPercentage}%` : overallTotal}
        </div>
        <div className="text-sm text-muted-foreground">
          {overallTargetTotal > 0
            ? `${overallTotal} / ${overallTargetTotal} pts`
            : 'total points'}
        </div>
      </div>

      {/* Circular Progress Charts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {behaviors.map((behavior, index) => {
          const hasTarget = behavior.targetPoints > 0;
          const percentage = hasTarget
            ? Math.round((behavior.totalPoints / behavior.targetPoints) * 100)
            : 0;
          const displayPercentage = Math.min(percentage, 100);
          const color = COLORS[index % COLORS.length];

          const chartData = [{ value: displayPercentage, fill: color }];
          const chartConfig = { value: { label: behavior.name, color } };

          return (
            <div key={behavior._id} className="flex flex-col items-center">
              <ChartContainer config={chartConfig} className="h-20 w-20">
                <RadialBarChart
                  data={chartData}
                  startAngle={90}
                  endAngle={-270}
                  innerRadius="70%"
                  outerRadius="100%"
                >
                  <PolarAngleAxis
                    type="number"
                    domain={[0, 100]}
                    angleAxisId={0}
                    tick={false}
                  />
                  <RadialBar
                    dataKey="value"
                    background={{ fill: 'hsl(var(--muted))' }}
                    cornerRadius={10}
                  />
                </RadialBarChart>
              </ChartContainer>
              <div className="text-center mt-1">
                <div className="text-sm font-medium">{behavior.name}</div>
                <div className="text-xs text-muted-foreground">
                  {hasTarget ? `${percentage}%` : `${behavior.totalPoints} pts`}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ComparisonSection() {
  // Default to last week (Monday to Sunday)
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const lastWeekDate = subWeeks(new Date(), 1);
    return {
      from: startOfWeek(lastWeekDate, { weekStartsOn: 1 }),
      to: endOfWeek(lastWeekDate, { weekStartsOn: 1 }),
    };
  });

  const { data: stats } = useSuspenseQuery(
    convexQuery(api.behaviorLogs.getStatsForDateRange, {
      startDate: format(dateRange.from, 'yyyy-MM-dd'),
      endDate: format(dateRange.to, 'yyyy-MM-dd'),
    }),
  );

  const { behaviors } = stats;

  if (behaviors.length === 0) {
    return null;
  }

  const overallTotal = behaviors.reduce((sum, b) => sum + b.totalPoints, 0);
  const overallTargetTotal = behaviors.reduce((sum, b) => sum + b.targetPoints, 0);
  const overallPercentage = overallTargetTotal > 0 ? Math.round((overallTotal / overallTargetTotal) * 100) : 0;

  return (
    <div className="border-t pt-6 mt-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm text-muted-foreground">Compare</h2>
        <DateRangePicker dateRange={dateRange} onDateRangeChange={setDateRange} />
      </div>

      {/* Total Points */}
      <div className="text-center mb-6">
        <div className="text-3xl font-bold">
          {overallTargetTotal > 0 ? `${overallPercentage}%` : overallTotal}
        </div>
        <div className="text-sm text-muted-foreground">
          {overallTargetTotal > 0
            ? `${overallTotal} / ${overallTargetTotal} pts`
            : 'total points'}
        </div>
      </div>

      {/* Circular Progress Charts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {behaviors.map((behavior, index) => {
          const hasTarget = behavior.targetPoints > 0;
          const percentage = hasTarget
            ? Math.round((behavior.totalPoints / behavior.targetPoints) * 100)
            : 0;
          const displayPercentage = Math.min(percentage, 100);
          const color = COLORS[index % COLORS.length];

          const chartData = [{ value: displayPercentage, fill: color }];
          const chartConfig = { value: { label: behavior.name, color } };

          return (
            <div key={behavior._id} className="flex flex-col items-center">
              <ChartContainer config={chartConfig} className="h-20 w-20">
                <RadialBarChart
                  data={chartData}
                  startAngle={90}
                  endAngle={-270}
                  innerRadius="70%"
                  outerRadius="100%"
                >
                  <PolarAngleAxis
                    type="number"
                    domain={[0, 100]}
                    angleAxisId={0}
                    tick={false}
                  />
                  <RadialBar
                    dataKey="value"
                    background={{ fill: 'hsl(var(--muted))' }}
                    cornerRadius={10}
                  />
                </RadialBarChart>
              </ChartContainer>
              <div className="text-center mt-1">
                <div className="text-sm font-medium">{behavior.name}</div>
                <div className="text-xs text-muted-foreground">
                  {hasTarget ? `${percentage}%` : `${behavior.totalPoints} pts`}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Reusable loading spinner
function Spinner({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      className={`${className} animate-spin text-muted`}
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

function NavLink({ to, label, description }: { to: string; label: string; description: string }) {
  const queryClient = useQueryClient();

  // Check if we're currently navigating to this specific route
  const isNavigating = useRouterState({
    select: (s) => s.isTransitioning && s.location.pathname === to,
  });

  const prefetch = () => {
    if (to === '/log') {
      const today = new Date().toISOString().split('T')[0];
      queryClient.prefetchQuery(convexQuery(api.behaviors.list, { activeOnly: true }));
      queryClient.prefetchQuery(convexQuery(api.behaviorLogs.listByDate, { dateKey: today }));
    } else if (to === '/behaviors') {
      queryClient.prefetchQuery(convexQuery(api.behaviors.list, {}));
    }
  };

  return (
    <Link
      to={to}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      aria-busy={isNavigating}
      className="flex items-center justify-between p-4 -mx-4 hover:bg-foreground/5 transition-colors rounded-lg"
    >
      <div>
        <div className="font-medium">{label}</div>
        <div className="text-sm text-muted">{description}</div>
      </div>
      {isNavigating ? (
        <Spinner />
      ) : (
        <svg className="w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
        </svg>
      )}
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
