import type { QueryCtx, MutationCtx } from "../_generated/server";

export async function getUserByWorkosId(
  ctx: QueryCtx,
  workosUserId: string,
) {
  return await ctx.db
    .query("users")
    .withIndex("by_workosUserId", (q) => q.eq("workosUserId", workosUserId))
    .unique();
}

export async function createUser(
    ctx: MutationCtx,
    data: { workosUserId: string; email?: string; name?: string },
  ) {
    const id = await ctx.db.insert("users", {
      ...data,
      timezone: undefined,
      createdAt: Date.now(),
    });
    const user = await ctx.db.get(id);
    if (!user) throw new Error("Failed to create user");
    return user;
  }

  // For queries - only reads, returns null if user doesn't exist
  export async function getUser(ctx: QueryCtx) {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const workosUserId = identity.subject;
    return await getUserByWorkosId(ctx, workosUserId);
  }

  // For mutations - creates user if doesn't exist
  export async function getOrCreateUser(ctx: MutationCtx) {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const workosUserId = identity.subject;
    const existing = await getUserByWorkosId(ctx, workosUserId);
    if (existing) return existing;

    return createUser(ctx, {
      workosUserId,
      email: identity.email ?? undefined,
      name: identity.name ?? undefined,
    });
  }