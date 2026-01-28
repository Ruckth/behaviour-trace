import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getOrCreateUser, getUser } from "./_utils/auth";

function isWeekInRange(
  weekKey: string,
  from: string,
  to?: string,
) {
  if (weekKey < from) return false;
  if (to && weekKey >= to) return false;
  return true;
}

export const getForWeek = query({
  args: {
    behaviorId: v.id("behaviors"),
    weekKey: v.string(), // "YYYY-Www"
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return null;

    const targets = await ctx.db
      .query("behaviorTargets")
      .withIndex("by_userId_behaviorId_from", (q) =>
        q
          .eq("userId", user._id)
          .eq("behaviorId", args.behaviorId)
          .lte("effectiveFromWeekKey", args.weekKey),
      )
      .collect();

    const latest = targets[targets.length - 1];
    if (!latest) return null;

    if (
      !isWeekInRange(
        args.weekKey,
        latest.effectiveFromWeekKey,
        latest.effectiveToWeekKey ?? undefined,
      )
    ) {
      return null;
    }

    return latest;
  },
});

export const setWeeklyTarget = mutation({
  args: {
    behaviorId: v.id("behaviors"),
    effectiveFromWeekKey: v.string(), // "YYYY-Www"
    targetAmount: v.number(),
  },
  handler: async (ctx, args) => {
    const user = await getOrCreateUser(ctx);

    const behavior = await ctx.db.get(args.behaviorId);
    if (!behavior || behavior.userId !== user._id) {
      throw new Error("Behavior not found");
    }

    // Close currently active target (if any) by setting its end to the
    // new target's start week (exclusive end).
    const existing = await ctx.db
      .query("behaviorTargets")
      .withIndex("by_userId_behaviorId", (q) =>
        q.eq("userId", user._id).eq("behaviorId", args.behaviorId),
      )
      .collect();

    const current = existing.find((t) =>
      isWeekInRange(
        args.effectiveFromWeekKey,
        t.effectiveFromWeekKey,
        t.effectiveToWeekKey ?? undefined,
      ),
    );

    if (current && !current.effectiveToWeekKey) {
      await ctx.db.patch(current._id, {
        effectiveToWeekKey: args.effectiveFromWeekKey,
      });
    }

    return await ctx.db.insert("behaviorTargets", {
      userId: user._id,
      behaviorId: args.behaviorId,
      targetAmount: args.targetAmount,
      scorePerUnit: behavior.scorePerUnit,
      effectiveFromWeekKey: args.effectiveFromWeekKey,
      effectiveToWeekKey: undefined,
      createdAt: Date.now(),
    });
  },
});