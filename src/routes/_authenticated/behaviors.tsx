import { Link, createFileRoute } from '@tanstack/react-router';
import { useMutation } from 'convex/react';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../convex/_generated/api';
import { useState } from 'react';
import type { Id } from '../../../convex/_generated/dataModel';

export const Route = createFileRoute('/_authenticated/behaviors')({
  component: BehaviorsPage,
});

function BehaviorsPage() {
  const { data: behaviors } = useSuspenseQuery(convexQuery(api.behaviors.list, {}));
  const createBehavior = useMutation(api.behaviors.create);
  const updateBehavior = useMutation(api.behaviors.update);
  const removeBehavior = useMutation(api.behaviors.remove);
  const queryClient = useQueryClient();

  const [newBehavior, setNewBehavior] = useState({ name: '', unitName: '', scorePerUnit: '' });
  const [editingId, setEditingId] = useState<Id<'behaviors'> | null>(null);
  const [editForm, setEditForm] = useState({ name: '', unitName: '', scorePerUnit: '' });

  const activeBehaviors = behaviors.filter((b) => b.isActive);
  const archivedBehaviors = behaviors.filter((b) => !b.isActive);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBehavior.name || !newBehavior.unitName || !newBehavior.scorePerUnit) return;

    await createBehavior({
      name: newBehavior.name,
      unitName: newBehavior.unitName,
      scorePerUnit: Number(newBehavior.scorePerUnit),
    });
    setNewBehavior({ name: '', unitName: '', scorePerUnit: '' });
    queryClient.invalidateQueries({ queryKey: convexQuery(api.behaviors.list, {}).queryKey });
  };

  const startEdit = (behavior: (typeof behaviors)[0]) => {
    setEditingId(behavior._id);
    setEditForm({
      name: behavior.name,
      unitName: behavior.unitName,
      scorePerUnit: String(behavior.scorePerUnit),
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({ name: '', unitName: '', scorePerUnit: '' });
  };

  const saveEdit = async () => {
    if (!editingId || !editForm.name || !editForm.unitName || !editForm.scorePerUnit) return;

    await updateBehavior({
      behaviorId: editingId,
      name: editForm.name,
      unitName: editForm.unitName,
      scorePerUnit: Number(editForm.scorePerUnit),
    });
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
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b">
        <div className="max-w-xl mx-auto px-4 h-14 flex items-center">
          <Link to="/" className="mr-6 text-muted hover:text-foreground transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <span className="font-semibold">Behaviors</span>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-6">
        {/* Add New Behavior */}
        <form onSubmit={handleCreate} className="pb-6 border-b">
          <div className="text-sm text-muted mb-3">New behavior</div>
          <div className="space-y-3">
            <input
              type="text"
              value={newBehavior.name}
              onChange={(e) => setNewBehavior({ ...newBehavior, name: e.target.value })}
              placeholder="Name (e.g., Gym)"
              className="w-full h-11 px-4 border rounded-lg bg-transparent"
            />
            <div className="flex gap-3">
              <input
                type="text"
                value={newBehavior.unitName}
                onChange={(e) => setNewBehavior({ ...newBehavior, unitName: e.target.value })}
                placeholder="Unit (e.g., session)"
                className="flex-1 h-11 px-4 border rounded-lg bg-transparent"
              />
              <input
                type="number"
                value={newBehavior.scorePerUnit}
                onChange={(e) => setNewBehavior({ ...newBehavior, scorePerUnit: e.target.value })}
                placeholder="Points"
                className="w-24 h-11 px-4 border rounded-lg bg-transparent"
              />
            </div>
            <button
              type="submit"
              disabled={!newBehavior.name || !newBehavior.unitName || !newBehavior.scorePerUnit}
              className="h-10 px-5 bg-foreground text-background rounded-full text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </form>

        {/* Active Behaviors */}
        <section className="py-6">
          <div className="text-sm text-muted mb-3">
            Active {activeBehaviors.length > 0 && `(${activeBehaviors.length})`}
          </div>
          {activeBehaviors.length === 0 ? (
            <p className="text-muted py-4">No behaviors yet</p>
          ) : (
            <div className="divide-y">
              {activeBehaviors.map((behavior) => (
                <div key={behavior._id} className="py-4">
                  {editingId === behavior._id ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="w-full h-10 px-3 border rounded-lg bg-transparent text-sm"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editForm.unitName}
                          onChange={(e) => setEditForm({ ...editForm, unitName: e.target.value })}
                          className="flex-1 h-10 px-3 border rounded-lg bg-transparent text-sm"
                        />
                        <input
                          type="number"
                          value={editForm.scorePerUnit}
                          onChange={(e) => setEditForm({ ...editForm, scorePerUnit: e.target.value })}
                          className="w-20 h-10 px-3 border rounded-lg bg-transparent text-sm"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={saveEdit}
                          className="h-8 px-4 bg-foreground text-background rounded-full text-sm font-medium"
                        >
                          Save
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="h-8 px-4 text-muted hover:text-foreground text-sm"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{behavior.name}</div>
                        <div className="text-sm text-muted">
                          {behavior.scorePerUnit} pts / {behavior.unitName}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => startEdit(behavior)}
                          className="h-8 px-3 text-sm text-muted hover:text-foreground transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleArchive(behavior._id)}
                          className="h-8 px-3 text-sm text-muted hover:text-red-500 transition-colors"
                        >
                          Archive
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Archived Behaviors */}
        {archivedBehaviors.length > 0 && (
          <section className="py-6 border-t">
            <div className="text-sm text-muted mb-3">Archived ({archivedBehaviors.length})</div>
            <div className="divide-y">
              {archivedBehaviors.map((behavior) => (
                <div key={behavior._id} className="py-4 flex items-center justify-between opacity-60">
                  <div>
                    <div className="font-medium">{behavior.name}</div>
                    <div className="text-sm text-muted">
                      {behavior.scorePerUnit} pts / {behavior.unitName}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRestore(behavior._id)}
                    className="h-8 px-3 text-sm text-muted hover:text-foreground transition-colors"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
