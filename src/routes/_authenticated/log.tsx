import { Link, createFileRoute, useRouterState } from '@tanstack/react-router';
import { useMutation } from 'convex/react';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../convex/_generated/api';
import { useState, Suspense, useCallback } from 'react';
import type { Id } from '../../../convex/_generated/dataModel';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { ThemeToggle } from '@/components/theme-toggle';

export const Route = createFileRoute('/_authenticated/log')({
  component: LogPage,
});

function LogSkeleton() {
  return (
    <div className="space-y-6">
      {/* Points Summary Skeleton */}
      <div className="bg-card border border-border/50 rounded-xl p-6 text-center">
        <div className="h-12 w-20 bg-muted/50 rounded mx-auto animate-pulse" />
        <div className="h-4 w-24 bg-muted/30 rounded mx-auto mt-2 animate-pulse" />
      </div>

      {/* Behavior List Skeleton */}
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-card border border-border/50 rounded-xl p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="h-5 w-24 bg-muted/50 rounded animate-pulse" />
                <div className="h-4 w-32 bg-muted/30 rounded mt-1 animate-pulse" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-12 bg-muted/50 rounded-lg animate-pulse" />
              <div className="h-9 w-20 bg-muted/30 rounded-lg animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatDateKey(date: Date): string {
  return date.toISOString().split('T')[0];
}

function formatDisplayDate(dateKey: string): string {
  const date = new Date(dateKey + 'T12:00:00');
  const today = formatDateKey(new Date());
  const yesterday = formatDateKey(new Date(Date.now() - 86400000));

  if (dateKey === today) return 'Today';
  if (dateKey === yesterday) return 'Yesterday';

  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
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

function LogPage() {
  const [selectedDate, setSelectedDate] = useState(() => formatDateKey(new Date()));
  const queryClient = useQueryClient();

  // Check if we're navigating back to home
  const isNavigatingHome = useRouterState({
    select: (s) => s.isTransitioning && s.location.pathname === '/',
  });

  const prefetchHome = useCallback(() => {
    const today = new Date();
    const currentWeekStart = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const currentWeekEnd = format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    queryClient.prefetchQuery(
      convexQuery(api.behaviorLogs.getStatsForDateRange, {
        startDate: currentWeekStart,
        endDate: currentWeekEnd,
      })
    );
  }, [queryClient]);

  const goToDate = (days: number) => {
    const date = new Date(selectedDate + 'T12:00:00');
    date.setDate(date.getDate() + days);
    setSelectedDate(formatDateKey(date));
  };

  const goToToday = () => {
    setSelectedDate(formatDateKey(new Date()));
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border/50">
        <div className="max-w-6xl mx-auto px-4 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center">
            <Link
              to="/"
              onMouseEnter={prefetchHome}
              onFocus={prefetchHome}
              aria-busy={isNavigatingHome}
              className="mr-4 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted/50"
            >
              {isNavigatingHome ? (
                <Spinner />
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
                </svg>
              )}
            </Link>
            <span className="font-semibold tracking-tight">Log</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => goToDate(-1)}
              className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-muted/50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={goToToday}
              className="text-sm font-medium min-w-[90px] text-center px-2 py-1 rounded-md hover:bg-muted/50 transition-colors"
            >
              {formatDisplayDate(selectedDate)}
            </button>
            <button
              onClick={() => goToDate(1)}
              className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-muted/50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <div className="ml-2 border-l border-border/50 pl-2">
              <ThemeToggle />
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 lg:px-8 py-6 lg:py-10">
        <Suspense fallback={<LogSkeleton />}>
          <LogContent selectedDate={selectedDate} />
        </Suspense>
      </main>
    </div>
  );
}

function LogContent({ selectedDate }: { selectedDate: string }) {
  const { data: behaviors } = useSuspenseQuery(
    convexQuery(api.behaviors.list, { activeOnly: true }),
  );
  const { data: logs } = useSuspenseQuery(
    convexQuery(api.behaviorLogs.listByDate, { dateKey: selectedDate }),
  );

  const createLog = useMutation(api.behaviorLogs.create);
  const removeLog = useMutation(api.behaviorLogs.remove);
  const queryClient = useQueryClient();

  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});

  const totalPoints = logs.reduce((sum, log) => sum + log.score, 0);
  const isToday = selectedDate === formatDateKey(new Date());

  const handleQuickLog = async (behaviorId: Id<'behaviors'>) => {
    await createLog({
      behaviorId,
      dateKey: selectedDate,
      amount: 1,
    });
    queryClient.invalidateQueries({
      queryKey: convexQuery(api.behaviorLogs.listByDate, { dateKey: selectedDate }).queryKey,
    });
  };

  const handleCustomLog = async (behaviorId: Id<'behaviors'>) => {
    const amount = Number(customAmounts[behaviorId]);
    if (!amount || amount <= 0) return;

    await createLog({
      behaviorId,
      dateKey: selectedDate,
      amount,
    });
    setCustomAmounts({ ...customAmounts, [behaviorId]: '' });
    queryClient.invalidateQueries({
      queryKey: convexQuery(api.behaviorLogs.listByDate, { dateKey: selectedDate }).queryKey,
    });
  };

  const handleDeleteLog = async (logId: Id<'behaviorLogs'>) => {
    await removeLog({ logId });
    queryClient.invalidateQueries({
      queryKey: convexQuery(api.behaviorLogs.listByDate, { dateKey: selectedDate }).queryKey,
    });
  };

  const getLogsForBehavior = (behaviorId: Id<'behaviors'>) => {
    return logs.filter((log) => log.behaviorId === behaviorId);
  };

  const getTotalForBehavior = (behaviorId: Id<'behaviors'>) => {
    return getLogsForBehavior(behaviorId).reduce((sum, log) => sum + log.amount, 0);
  };

  const getPointsForBehavior = (behaviorId: Id<'behaviors'>) => {
    return getLogsForBehavior(behaviorId).reduce((sum, log) => sum + log.score, 0);
  };

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Points Summary */}
      <div className="bg-card border border-border/50 rounded-xl p-6 lg:p-8 text-center">
        <div className="text-5xl lg:text-6xl font-bold tracking-tight">{totalPoints}</div>
        <div className="text-muted-foreground mt-1 lg:text-lg">points {isToday ? 'today' : 'this day'}</div>
      </div>

      {/* Behavior Logging */}
      {behaviors.length === 0 ? (
        <div className="bg-card border border-border/50 rounded-xl p-8 text-center">
          <p className="text-muted-foreground mb-4">No behaviors to log</p>
          <Link to="/behaviors" className="text-sm font-medium text-primary hover:underline">
            Add your first behavior
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {behaviors.map((behavior) => {
            const behaviorLogs = getLogsForBehavior(behavior._id);
            const totalAmount = getTotalForBehavior(behavior._id);
            const totalBehaviorPoints = getPointsForBehavior(behavior._id);

            return (
              <div key={behavior._id} className="bg-card border border-border/50 rounded-xl p-4 lg:p-5">
                {/* Behavior Header */}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="font-medium lg:text-lg">{behavior.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {behavior.scorePerUnit} pts / {behavior.unitName}
                    </div>
                  </div>
                  {totalAmount > 0 && (
                    <div className="text-right">
                      <div className="font-semibold text-lg lg:text-xl">{totalBehaviorPoints}</div>
                      <div className="text-sm text-muted-foreground">
                        {totalAmount} {behavior.unitName}{totalAmount !== 1 ? 's' : ''}
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleQuickLog(behavior._id)}
                    className="h-9 lg:h-10 px-4 border border-border rounded-lg text-sm font-medium hover:bg-accent/50 transition-colors"
                  >
                    +1
                  </button>
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={customAmounts[behavior._id] || ''}
                      onChange={(e) =>
                        setCustomAmounts({ ...customAmounts, [behavior._id]: e.target.value })
                      }
                      placeholder="Amount"
                      className="w-20 lg:w-24 h-9 lg:h-10 px-3 border border-border rounded-lg bg-transparent text-sm"
                    />
                    {customAmounts[behavior._id] && (
                      <button
                        onClick={() => handleCustomLog(behavior._id)}
                        className="h-9 lg:h-10 px-4 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
                      >
                        Add
                      </button>
                    )}
                  </div>
                </div>

                {/* Today's Logs */}
                {behaviorLogs.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {behaviorLogs.map((log) => (
                      <div
                        key={log._id}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-muted/50 rounded-lg text-sm group"
                      >
                        <span>{log.amount}</span>
                        <button
                          onClick={() => handleDeleteLog(log._id)}
                          className="w-4 h-4 flex items-center justify-center text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
