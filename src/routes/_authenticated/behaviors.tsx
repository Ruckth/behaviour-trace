import { Link, createFileRoute, useRouterState } from '@tanstack/react-router';
import { useMutation } from 'convex/react';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery, useQueryClient, useQuery } from '@tanstack/react-query';
import { api } from '../../../convex/_generated/api';
import { useState, Suspense, useCallback } from 'react';
import type { Id } from '../../../convex/_generated/dataModel';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { ThemeToggle } from '@/components/theme-toggle';

type BehaviorInfo = { _id: Id<'behaviors'>; name: string; unitName: string; scorePerUnit: number };

// Get current ISO week key
function getCurrentWeekKey(): string {
  const today = new Date();
  const year = today.getFullYear();
  const firstDay = new Date(year, 0, 1);
  const firstDayOfWeek = firstDay.getDay() || 7;
  const dayOfYear = Math.floor((today.getTime() - firstDay.getTime()) / (24 * 60 * 60 * 1000));
  const weekNumber = Math.ceil((dayOfYear + firstDayOfWeek) / 7);
  return `${year}-W${String(weekNumber).padStart(2, '0')}`;
}

export const Route = createFileRoute('/_authenticated/behaviors')({
  component: BehaviorsPage,
});

function BehaviorsSkeleton() {
  return (
    <div className="space-y-6">
      {/* New behavior form skeleton */}
      <div className="bg-card border border-border/50 rounded-xl p-5">
        <div className="h-4 w-24 bg-muted/50 rounded mb-4 animate-pulse" />
        <div className="space-y-3">
          <div className="h-11 bg-muted/30 rounded-lg animate-pulse" />
          <div className="flex gap-3">
            <div className="flex-1 h-11 bg-muted/30 rounded-lg animate-pulse" />
            <div className="w-24 h-11 bg-muted/30 rounded-lg animate-pulse" />
          </div>
          <div className="h-11 bg-muted/30 rounded-lg animate-pulse" />
        </div>
      </div>

      {/* Active behaviors skeleton */}
      <div className="bg-card border border-border/50 rounded-xl p-5">
        <div className="h-4 w-20 bg-muted/50 rounded mb-4 animate-pulse" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-4 bg-muted/20 rounded-lg flex items-center justify-between">
              <div>
                <div className="h-5 w-28 bg-muted/50 rounded animate-pulse" />
                <div className="h-4 w-40 bg-muted/30 rounded mt-1 animate-pulse" />
              </div>
              <div className="flex items-center gap-1">
                <div className="h-8 w-12 bg-muted/30 rounded-lg animate-pulse" />
                <div className="h-8 w-16 bg-muted/30 rounded-lg animate-pulse" />
              </div>
            </div>
          ))}
        </div>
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

function BehaviorsPage() {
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
            <span className="font-semibold tracking-tight">Behaviors</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 lg:px-8 py-6 lg:py-10">
        <Suspense fallback={<BehaviorsSkeleton />}>
          <BehaviorsContent />
        </Suspense>
      </main>
    </div>
  );
}

function BehaviorsContent() {
  const { data: behaviors } = useSuspenseQuery(convexQuery(api.behaviors.list, {}));
  const createBehavior = useMutation(api.behaviors.create);
  const updateBehavior = useMutation(api.behaviors.update);
  const removeBehavior = useMutation(api.behaviors.remove);
  const setWeeklyTarget = useMutation(api.behaviorTargets.setWeeklyTarget);
  const queryClient = useQueryClient();
  const currentWeekKey = getCurrentWeekKey();

  const [newBehavior, setNewBehavior] = useState({ name: '', unitName: '', scorePerUnit: '', weeklyTarget: '' });
  const [editingId, setEditingId] = useState<Id<'behaviors'> | null>(null);
  const [editForm, setEditForm] = useState({ name: '', unitName: '', scorePerUnit: '', weeklyTarget: '' });

  const activeBehaviors = behaviors.filter((b) => b.isActive);
  const archivedBehaviors = behaviors.filter((b) => !b.isActive);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBehavior.name || !newBehavior.unitName || !newBehavior.scorePerUnit) return;

    const behaviorId = await createBehavior({
      name: newBehavior.name,
      unitName: newBehavior.unitName,
      scorePerUnit: Number(newBehavior.scorePerUnit),
    });

    // Set weekly target if provided
    if (newBehavior.weeklyTarget) {
      await setWeeklyTarget({
        behaviorId,
        effectiveFromWeekKey: currentWeekKey,
        targetAmount: Number(newBehavior.weeklyTarget),
      });
    }

    setNewBehavior({ name: '', unitName: '', scorePerUnit: '', weeklyTarget: '' });
    queryClient.invalidateQueries({ queryKey: convexQuery(api.behaviors.list, {}).queryKey });
  };

  const startEdit = (behavior: BehaviorInfo, currentTarget?: number) => {
    setEditingId(behavior._id);
    setEditForm({
      name: behavior.name,
      unitName: behavior.unitName,
      scorePerUnit: String(behavior.scorePerUnit),
      weeklyTarget: currentTarget ? String(currentTarget) : '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({ name: '', unitName: '', scorePerUnit: '', weeklyTarget: '' });
  };

  const saveEdit = async () => {
    if (!editingId || !editForm.name || !editForm.unitName || !editForm.scorePerUnit) return;

    await updateBehavior({
      behaviorId: editingId,
      name: editForm.name,
      unitName: editForm.unitName,
      scorePerUnit: Number(editForm.scorePerUnit),
    });

    // Update weekly target if provided
    if (editForm.weeklyTarget) {
      await setWeeklyTarget({
        behaviorId: editingId,
        effectiveFromWeekKey: currentWeekKey,
        targetAmount: Number(editForm.weeklyTarget),
      });
    }

    cancelEdit();
    queryClient.invalidateQueries({ queryKey: convexQuery(api.behaviors.list, {}).queryKey });
  };

  const handleArchive = async (behaviorId: Id<'behaviors'>) => {
    await removeBehavior({ behaviorId });
    queryClient.invalidateQueries({ queryKey: convexQuery(api.behaviors.list, {}).queryKey });
  };

  const handleRestore = async (behaviorId: Id<'behaviors'>) => {
    await updateBehavior({ behaviorId, isActive: true });
    queryClient.invalidateQueries({ queryKey: convexQuery(api.behaviors.list, {}).queryKey });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
      {/* Add New Behavior - Sidebar on desktop */}
      <div className="lg:col-span-1">
        <form onSubmit={handleCreate} className="bg-card border border-border/50 rounded-xl p-5 lg:sticky lg:top-20">
          <div className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-4">New behavior</div>
          <div className="space-y-3">
            <input
              type="text"
              value={newBehavior.name}
              onChange={(e) => setNewBehavior({ ...newBehavior, name: e.target.value })}
              placeholder="Name (e.g., Gym)"
              className="w-full h-11 px-4 border border-border rounded-lg bg-transparent"
            />
            <div className="flex gap-3">
              <input
                type="text"
                value={newBehavior.unitName}
                onChange={(e) => setNewBehavior({ ...newBehavior, unitName: e.target.value })}
                placeholder="Unit (e.g., session)"
                className="flex-1 h-11 px-4 border border-border rounded-lg bg-transparent"
              />
              <input
                type="number"
                value={newBehavior.scorePerUnit}
                onChange={(e) => setNewBehavior({ ...newBehavior, scorePerUnit: e.target.value })}
                placeholder="Points"
                className="w-24 h-11 px-4 border border-border rounded-lg bg-transparent"
              />
            </div>
            <input
              type="number"
              value={newBehavior.weeklyTarget}
              onChange={(e) => setNewBehavior({ ...newBehavior, weeklyTarget: e.target.value })}
              placeholder="Weekly target (e.g., 3 sessions/week)"
              className="w-full h-11 px-4 border border-border rounded-lg bg-transparent"
            />
            <button
              type="submit"
              disabled={!newBehavior.name || !newBehavior.unitName || !newBehavior.scorePerUnit}
              className="w-full h-11 px-6 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              Add behavior
            </button>
          </div>
        </form>
      </div>

      {/* Behaviors List - Main content on desktop */}
      <div className="lg:col-span-2 space-y-6">
        {/* Active Behaviors */}
        <section className="bg-card border border-border/50 rounded-xl p-5">
          <div className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-4">
            Active {activeBehaviors.length > 0 && `(${activeBehaviors.length})`}
          </div>
          {activeBehaviors.length === 0 ? (
            <p className="text-muted-foreground py-4">No behaviors yet</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeBehaviors.map((behavior) => (
                <div key={behavior._id} className="p-4 bg-muted/30 rounded-lg">
                  {editingId === behavior._id ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full h-10 px-3 border border-border rounded-lg bg-transparent text-sm"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editForm.unitName}
                          onChange={(e) => setEditForm({ ...editForm, unitName: e.target.value })}
                          className="flex-1 h-10 px-3 border border-border rounded-lg bg-transparent text-sm"
                        />
                        <input
                          type="number"
                          value={editForm.scorePerUnit}
                          onChange={(e) => setEditForm({ ...editForm, scorePerUnit: e.target.value })}
                          className="w-20 h-10 px-3 border border-border rounded-lg bg-transparent text-sm"
                        />
                      </div>
                      <input
                        type="number"
                        value={editForm.weeklyTarget}
                        onChange={(e) => setEditForm({ ...editForm, weeklyTarget: e.target.value })}
                        placeholder="Weekly target"
                        className="w-full h-10 px-3 border border-border rounded-lg bg-transparent text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={saveEdit}
                          className="h-9 px-4 bg-primary text-primary-foreground rounded-lg text-sm font-medium"
                        >
                          Save
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="h-9 px-4 text-muted-foreground hover:text-foreground text-sm rounded-lg hover:bg-muted/50 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <BehaviorCard
                      behavior={behavior}
                      weekKey={currentWeekKey}
                      onEdit={startEdit}
                      onArchive={handleArchive}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Archived Behaviors */}
        {archivedBehaviors.length > 0 && (
          <section className="bg-card border border-border/50 rounded-xl p-5">
            <div className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-4">Archived ({archivedBehaviors.length})</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {archivedBehaviors.map((behavior) => (
                <div key={behavior._id} className="p-4 bg-muted/20 rounded-lg flex items-center justify-between opacity-70">
                  <div>
                    <div className="font-medium">{behavior.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {behavior.scorePerUnit} pts / {behavior.unitName}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRestore(behavior._id)}
                    className="h-8 px-3 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted/50"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// Sub-component that fetches and displays target for a behavior
function BehaviorCard({
  behavior,
  weekKey,
  onEdit,
  onArchive,
}: {
  behavior: BehaviorInfo;
  weekKey: string;
  onEdit: (behavior: BehaviorInfo, currentTarget?: number) => void;
  onArchive: (id: Id<'behaviors'>) => void;
}) {
  const { data: target } = useQuery(
    convexQuery(api.behaviorTargets.getForWeek, {
      behaviorId: behavior._id,
      weekKey,
    }),
  );

  return (
    <div className="flex items-center justify-between">
      <div>
        <div className="font-medium">{behavior.name}</div>
        <div className="text-sm text-muted-foreground">
          {behavior.scorePerUnit} pts / {behavior.unitName}
          {target && ` · ${target.targetAmount}/week`}
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          onClick={() => onEdit(behavior, target?.targetAmount)}
          className="h-8 px-3 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted/50"
        >
          Edit
        </button>
        <button
          onClick={() => onArchive(behavior._id)}
          className="h-8 px-3 text-sm text-muted-foreground hover:text-destructive transition-colors rounded-lg hover:bg-destructive/10"
        >
          Archive
        </button>
      </div>
    </div>
  );
}
