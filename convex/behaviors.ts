import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getOrCreateUser, getUser } from "./_utils/auth";

export const list = query({
  args: {
    activeOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return [];
    const userId = user._id;

    if (args.activeOnly) {
      return await ctx.db
        .query("behaviors")
        .withIndex("by_userId_isActive", (q) =>
          q.eq("userId", userId).eq("isActive", true),
        )
        .collect();
    }

    return await ctx.db
      .query("behaviors")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    unitName: v.string(),
    scorePerUnit: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await getOrCreateUser(ctx);

    const now = Date.now();
    return await ctx.db.insert("behaviors", {
      userId: user._id,
      name: args.name.trim(),
      unitName: args.unitName.trim(),
      scorePerUnit: args.scorePerUnit,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const get = query({
  args: {
    behaviorId: v.id("behaviors"),
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return null;

    const behavior = await ctx.db.get(args.behaviorId);
    if (!behavior || behavior.userId !== user._id) {
      return null;
    }
    return behavior;
  },
});

export const update = mutation({
  args: {
    behaviorId: v.id("behaviors"),
    name: v.optional(v.string()),
    unitName: v.optional(v.string()),
    scorePerUnit: v.optional(v.number()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const user = await getOrCreateUser(ctx);

    const behavior = await ctx.db.get(args.behaviorId);
    if (!behavior || behavior.userId !== user._id) {
      throw new Error("Behavior not found");
    }

    const updates: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.name !== undefined) updates.name = args.name.trim();
    if (args.unitName !== undefined) updates.unitName = args.unitName.trim();
    if (args.scorePerUnit !== undefined) updates.scorePerUnit = args.scorePerUnit;
    if (args.isActive !== undefined) updates.isActive = args.isActive;

    await ctx.db.patch(args.behaviorId, updates);
  },
});

export const remove = mutation({
  args: {
    behaviorId: v.id("behaviors"),
  },
  handler: async (ctx, args) => {
    const user = await getOrCreateUser(ctx);

    const behavior = await ctx.db.get(args.behaviorId);
    if (!behavior || behavior.userId !== user._id) {
      throw new Error("Behavior not found");
    }

    await ctx.db.patch(args.behaviorId, {
      isActive: false,
      updatedAt: Date.now(),
    });
  },
});