import { Link, createFileRoute } from '@tanstack/react-router';
import { useMutation } from 'convex/react';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../convex/_generated/api';
import { useState } from 'react';
import type { Id } from '../../../convex/_generated/dataModel';

export const Route = createFileRoute('/_authenticated/log')({
  component: LogPage,
});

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

function LogPage() {
  const [selectedDate, setSelectedDate] = useState(() => formatDateKey(new Date()));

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

  const goToDate = (days: number) => {
    const date = new Date(selectedDate + 'T12:00:00');
    date.setDate(date.getDate() + days);
    setSelectedDate(formatDateKey(date));
  };

  const goToToday = () => {
    setSelectedDate(formatDateKey(new Date()));
  };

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
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center">
            <Link to="/" className="mr-6 text-muted hover:text-foreground transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <span className="font-semibold">Log</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => goToDate(-1)}
              className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <button
              onClick={goToToday}
              className="text-sm font-medium min-w-[80px] text-center"
            >
              {formatDisplayDate(selectedDate)}
            </button>
            <button
              onClick={() => goToDate(1)}
              className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-6">
        {/* Points Summary */}
        <div className="text-center py-8 border-b">
          <div className="text-5xl font-bold">{totalPoints}</div>
          <div className="text-muted mt-1">points {isToday ? 'today' : 'this day'}</div>
        </div>

        {/* Behavior Logging */}
        {behaviors.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted mb-4">No behaviors to log</p>
            <Link to="/behaviors" className="text-sm font-medium hover:underline">
              Add your first behavior
            </Link>
          </div>
        ) : (
          <div className="divide-y">
            {behaviors.map((behavior) => {
              const behaviorLogs = getLogsForBehavior(behavior._id);
              const totalAmount = getTotalForBehavior(behavior._id);
              const totalBehaviorPoints = getPointsForBehavior(behavior._id);

              return (
                <div key={behavior._id} className="py-5">
                  {/* Behavior Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="font-medium">{behavior.name}</div>
                      <div className="text-sm text-muted">
                        {behavior.scorePerUnit} pts / {behavior.unitName}
                      </div>
                    </div>
                    {totalAmount > 0 && (
                      <div className="text-right">
                        <div className="font-semibold">{totalBehaviorPoints}</div>
                        <div className="text-sm text-muted">
                          {totalAmount} {behavior.unitName}{totalAmount !== 1 ? 's' : ''}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleQuickLog(behavior._id)}
                      className="h-9 px-4 border rounded-full text-sm font-medium hover:bg-foreground/5 transition-colors"
                    >
                      +1
                    </button>
                    <div className="flex items-center gap-1 flex-1">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={customAmounts[behavior._id] || ''}
                        onChange={(e) =>
                          setCustomAmounts({ ...customAmounts, [behavior._id]: e.target.value })
                        }
                        placeholder="Amount"
                        className="w-20 h-9 px-3 border rounded-full bg-transparent text-sm"
                      />
                      {customAmounts[behavior._id] && (
                        <button
                          onClick={() => handleCustomLog(behavior._id)}
                          className="h-9 px-4 bg-foreground text-background rounded-full text-sm font-medium"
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
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-foreground/5 rounded-full text-sm group"
                        >
                          <span>{log.amount}</span>
                          <button
                            onClick={() => handleDeleteLog(log._id)}
                            className="w-4 h-4 flex items-center justify-center text-muted hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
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
      </main>
    </div>
  );
}
