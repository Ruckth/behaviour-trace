import { Link, createFileRoute, useRouterState, useNavigate } from '@tanstack/react-router';
import { Authenticated, Unauthenticated } from 'convex/react';
import { useAuth } from '@workos/authkit-tanstack-react-start/client';
import { getAuth, getSignInUrl, getSignUpUrl } from '@workos/authkit-tanstack-react-start';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../convex/_generated/api';
import { useState, Suspense, useMemo } from 'react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ChartContainer } from '@/components/ui/chart';
import { ThemeToggle } from '@/components/theme-toggle';
import { RadialBarChart, RadialBar } from 'recharts';
import { format, startOfWeek, endOfWeek, subWeeks, parseISO, isValid } from 'date-fns';
import type { User } from '@workos/authkit-tanstack-react-start';

type SearchParams = {
  progressFrom?: string;
  progressTo?: string;
  compareFrom?: string;
  compareTo?: string;
};

function parseDate(dateStr: string | undefined): Date | undefined {
  if (!dateStr) return undefined;
  try {
    const date = parseISO(dateStr);
    return isValid(date) ? date : undefined;
  } catch {
    return undefined;
  }
}

export const Route = createFileRoute('/')({
  component: Home,
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    progressFrom: typeof search.progressFrom === 'string' ? search.progressFrom : undefined,
    progressTo: typeof search.progressTo === 'string' ? search.progressTo : undefined,
    compareFrom: typeof search.compareFrom === 'string' ? search.compareFrom : undefined,
    compareTo: typeof search.compareTo === 'string' ? search.compareTo : undefined,
  }),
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
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
              <svg className="w-4 h-4 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <span className="font-semibold text-lg tracking-tight">BehaviorTrace</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user && <UserMenu user={user} />}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 lg:px-8">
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
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center mb-6 shadow-lg">
        <svg className="w-8 h-8 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      </div>
      <h1 className="text-3xl font-bold mb-2 tracking-tight">BehaviorTrace</h1>
      <p className="text-muted-foreground mb-10 text-center max-w-xs">
        Track your daily behaviors, measure outcomes, and see how your habits shape results.
      </p>

      <div className="w-full max-w-xs space-y-3">
        <a href={signInUrl} className="block">
          <button className="w-full h-12 bg-primary text-primary-foreground rounded-xl font-medium hover:opacity-90 transition-all shadow-sm hover:shadow-md">
            Sign in
          </button>
        </a>
        <a href={signUpUrl} className="block">
          <button className="w-full h-12 border border-border rounded-xl font-medium hover:bg-accent/50 transition-all">
            Create account
          </button>
        </a>
      </div>
    </div>
  );
}

function AuthenticatedHome() {
  return (
    <div className="py-6 lg:py-10 space-y-6 lg:space-y-8">
      {/* Navigation - horizontal on desktop */}
      <nav className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <NavLink
          to="/log"
          label="Log"
          description="Track your daily behaviors"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          }
        />
        <NavLink
          to="/behaviors"
          label="Behaviors"
          description="Manage what you track"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
            </svg>
          }
        />
      </nav>

      {/* Progress sections - side by side on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Suspense fallback={<ProgressSkeleton />}>
          <ProgressSection />
        </Suspense>

        <Suspense fallback={<ProgressSkeleton />}>
          <ComparisonSection />
        </Suspense>
      </div>
    </div>
  );
}

function ProgressSkeleton() {
  return (
    <div className="bg-card border border-border/50 rounded-xl p-5">
      <div className="h-4 w-24 bg-muted/50 rounded mb-4 animate-pulse" />
      <div className="h-64 bg-muted/30 rounded-lg animate-pulse" />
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
  const search = Route.useSearch();
  const navigate = useNavigate();

  // Compute date range from URL params with fallback to current week
  const dateRange = useMemo<DateRange>(() => {
    const today = new Date();
    const defaultFrom = startOfWeek(today, { weekStartsOn: 1 });
    const defaultTo = endOfWeek(today, { weekStartsOn: 1 });

    const from = parseDate(search.progressFrom) ?? defaultFrom;
    const to = parseDate(search.progressTo) ?? defaultTo;

    return { from, to };
  }, [search.progressFrom, search.progressTo]);

  const handleDateRangeChange = (range: DateRange) => {
    navigate({
      to: '/',
      search: (prev) => ({
        ...prev,
        progressFrom: format(range.from, 'yyyy-MM-dd'),
        progressTo: format(range.to, 'yyyy-MM-dd'),
      }),
      replace: true,
    });
  };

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
    <div className="bg-card border border-border/50 rounded-xl p-5">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Progress</h2>
        <DateRangePicker dateRange={dateRange} onDateRangeChange={handleDateRangeChange} />
      </div>

      {/* Total Points */}
      <div className="text-center mb-6 py-4">
        <div className="text-4xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
          {overallTargetTotal > 0 ? `${overallPercentage}%` : overallTotal}
        </div>
        <div className="text-sm text-muted-foreground mt-1">
          {overallTargetTotal > 0
            ? `${overallTotal} / ${overallTargetTotal} pts`
            : 'total points'}
        </div>
      </div>

      {/* Circular Progress Charts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {behaviors.map((behavior, index) => {
          const hasTarget = behavior.targetPoints > 0;
          const percentage = hasTarget
            ? Math.round((behavior.totalPoints / behavior.targetPoints) * 100)
            : 0;
          // Show full circle if has activity but no target, otherwise show percentage
          const displayPercentage = hasTarget ? Math.min(percentage, 100) : (behavior.totalPoints > 0 ? 100 : 0);
          const color = COLORS[index % COLORS.length];

          // Calculate end angle based on percentage (90 = top, goes clockwise)
          const endAngle = 90 - (displayPercentage / 100) * 360;
          const chartData = [{ value: 100, fill: color }];
          const chartConfig = { value: { label: behavior.name, color } };

          return (
            <div key={behavior._id} className="flex flex-col items-center p-3 rounded-lg hover:bg-muted/30 transition-colors">
              <ChartContainer config={chartConfig} className="h-20 w-20 lg:h-24 lg:w-24">
                <RadialBarChart
                  data={chartData}
                  startAngle={90}
                  endAngle={endAngle}
                  innerRadius="70%"
                  outerRadius="100%"
                >
                  <RadialBar
                    dataKey="value"
                    background={{ fill: 'hsl(var(--muted))' }}
                    cornerRadius={10}
                  />
                </RadialBarChart>
              </ChartContainer>
              <div className="text-center mt-2">
                <div className="text-sm font-medium truncate max-w-[100px] lg:max-w-[120px]">{behavior.name}</div>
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
  const search = Route.useSearch();
  const navigate = useNavigate();

  // Compute date range from URL params with fallback to last week
  const dateRange = useMemo<DateRange>(() => {
    const lastWeekDate = subWeeks(new Date(), 1);
    const defaultFrom = startOfWeek(lastWeekDate, { weekStartsOn: 1 });
    const defaultTo = endOfWeek(lastWeekDate, { weekStartsOn: 1 });

    const from = parseDate(search.compareFrom) ?? defaultFrom;
    const to = parseDate(search.compareTo) ?? defaultTo;

    return { from, to };
  }, [search.compareFrom, search.compareTo]);

  const handleDateRangeChange = (range: DateRange) => {
    navigate({
      to: '/',
      search: (prev) => ({
        ...prev,
        compareFrom: format(range.from, 'yyyy-MM-dd'),
        compareTo: format(range.to, 'yyyy-MM-dd'),
      }),
      replace: true,
    });
  };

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
    <div className="bg-card border border-border/50 rounded-xl p-5">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Compare</h2>
        <DateRangePicker dateRange={dateRange} onDateRangeChange={handleDateRangeChange} />
      </div>

      {/* Total Points */}
      <div className="text-center mb-6 py-4">
        <div className="text-4xl font-bold tracking-tight">
          {overallTargetTotal > 0 ? `${overallPercentage}%` : overallTotal}
        </div>
        <div className="text-sm text-muted-foreground mt-1">
          {overallTargetTotal > 0
            ? `${overallTotal} / ${overallTargetTotal} pts`
            : 'total points'}
        </div>
      </div>

      {/* Circular Progress Charts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {behaviors.map((behavior, index) => {
          const hasTarget = behavior.targetPoints > 0;
          const percentage = hasTarget
            ? Math.round((behavior.totalPoints / behavior.targetPoints) * 100)
            : 0;
          // Show full circle if has activity but no target, otherwise show percentage
          const displayPercentage = hasTarget ? Math.min(percentage, 100) : (behavior.totalPoints > 0 ? 100 : 0);
          const color = COLORS[index % COLORS.length];

          // Calculate end angle based on percentage (90 = top, goes clockwise)
          const endAngle = 90 - (displayPercentage / 100) * 360;
          const chartData = [{ value: 100, fill: color }];
          const chartConfig = { value: { label: behavior.name, color } };

          return (
            <div key={behavior._id} className="flex flex-col items-center p-3 rounded-lg hover:bg-muted/30 transition-colors">
              <ChartContainer config={chartConfig} className="h-20 w-20 lg:h-24 lg:w-24">
                <RadialBarChart
                  data={chartData}
                  startAngle={90}
                  endAngle={endAngle}
                  innerRadius="70%"
                  outerRadius="100%"
                >
                  <RadialBar
                    dataKey="value"
                    background={{ fill: 'hsl(var(--muted))' }}
                    cornerRadius={10}
                  />
                </RadialBarChart>
              </ChartContainer>
              <div className="text-center mt-2">
                <div className="text-sm font-medium truncate max-w-[100px] lg:max-w-[120px]">{behavior.name}</div>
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

function NavLink({ to, label, description, icon }: { to: string; label: string; description: string; icon: React.ReactNode }) {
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
      className="flex items-center gap-4 p-4 bg-card hover:bg-accent/50 border border-border/50 rounded-xl transition-all hover:shadow-sm group"
    >
      <div className="w-10 h-10 rounded-lg bg-muted/50 flex items-center justify-center text-muted-foreground group-hover:text-foreground transition-colors">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium">{label}</div>
        <div className="text-sm text-muted-foreground">{description}</div>
      </div>
      {isNavigating ? (
        <Spinner />
      ) : (
        <svg className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
        </svg>
      )}
    </Link>
  );
}

function UserMenu({ user }: { user: User }) {
  const { signOut } = useAuth();

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground hidden sm:block max-w-[120px] truncate">{user.email}</span>
      <button
        onClick={() => signOut()}
        className="text-sm text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded-md hover:bg-muted/50"
      >
        Sign out
      </button>
    </div>
  );
}
