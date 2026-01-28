import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getOrCreateUser, getUser } from "./_utils/auth";

// Helper to get ISO week key from date key (YYYY-MM-DD -> YYYY-Www)
function getWeekKeyFromDateKey(dateKey: string): string {
  const date = new Date(dateKey + "T12:00:00Z"); // noon UTC to avoid timezone issues
  const year = date.getUTCFullYear();

  // Get the first day of the year
  const firstDay = new Date(Date.UTC(year, 0, 1));
  const firstDayOfWeek = firstDay.getUTCDay() || 7; // Convert Sunday (0) to 7

  // Calculate ISO week number
  const dayOfYear = Math.floor(
    (date.getTime() - firstDay.getTime()) / (24 * 60 * 60 * 1000),
  );
  const weekNumber = Math.ceil((dayOfYear + firstDayOfWeek) / 7);

  // Handle edge cases for first/last week
  let isoYear = year;
  let isoWeek = weekNumber;

  if (weekNumber === 0) {
    // Last week of previous year
    isoYear = year - 1;
    isoWeek = getWeeksInYear(year - 1);
  } else if (weekNumber > getWeeksInYear(year)) {
    // First week of next year
    isoYear = year + 1;
    isoWeek = 1;
  }

  return `${isoYear}-W${String(isoWeek).padStart(2, "0")}`;
}

// Helper to get number of ISO weeks in a year
function getWeeksInYear(year: number): number {
  const dec31 = new Date(Date.UTC(year, 11, 31));
  const dayOfWeek = dec31.getUTCDay() || 7;
  // If Dec 31 is Thursday or earlier in the week, it's week 52/53
  return dayOfWeek === 4 || (dayOfWeek === 5 && isLeapYear(year)) ? 53 : 52;
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// Helper to get month key from date key (YYYY-MM-DD -> YYYY-MM)
function getMonthKeyFromDateKey(dateKey: string): string {
  return dateKey.substring(0, 7);
}

export const create = mutation({
  args: {
    behaviorId: v.id("behaviors"),
    dateKey: v.string(), // YYYY-MM-DD
    amount: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getOrCreateUser(ctx);

    // Verify behavior belongs to user
    const behavior = await ctx.db.get(args.behaviorId);
    if (!behavior || behavior.userId !== user._id) {
      throw new Error("Behavior not found");
    }

    const weekKey = getWeekKeyFromDateKey(args.dateKey);
    const monthKey = getMonthKeyFromDateKey(args.dateKey);
    const score = args.amount * behavior.scorePerUnit;

    return await ctx.db.insert("behaviorLogs", {
      userId: user._id,
      behaviorId: args.behaviorId,
      dateKey: args.dateKey,
      weekKey,
      monthKey,
      amount: args.amount,
      scorePerUnit: behavior.scorePerUnit,
      score,
      note: args.note?.trim(),
      createdAt: Date.now(),
    });
  },
});

export const listByDate = query({
  args: {
    dateKey: v.string(), // YYYY-MM-DD
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return [];
    const userId = user._id;

    return await ctx.db
      .query("behaviorLogs")
      .withIndex("by_userId_dateKey", (q) =>
        q.eq("userId", userId).eq("dateKey", args.dateKey),
      )
      .collect();
  },
});

export const listByWeek = query({
  args: {
    weekKey: v.string(), // YYYY-Www
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return [];
    const userId = user._id;

    return await ctx.db
      .query("behaviorLogs")
      .withIndex("by_userId_weekKey", (q) =>
        q.eq("userId", userId).eq("weekKey", args.weekKey),
      )
      .collect();
  },
});

export const update = mutation({
  args: {
    logId: v.id("behaviorLogs"),
    amount: v.optional(v.number()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getOrCreateUser(ctx);

    const log = await ctx.db.get(args.logId);
    if (!log || log.userId !== user._id) {
      throw new Error("Log not found");
    }

    const updates: Partial<{
      amount: number;
      score: number;
      note: string;
    }> = {};

    if (args.amount !== undefined) {
      updates.amount = args.amount;
      updates.score = args.amount * log.scorePerUnit;
    }

    if (args.note !== undefined) {
      updates.note = args.note.trim();
    }

    await ctx.db.patch(args.logId, updates);
  },
});

export const remove = mutation({
  args: {
    logId: v.id("behaviorLogs"),
  },
  handler: async (ctx, args) => {
    const user = await getOrCreateUser(ctx);

    const log = await ctx.db.get(args.logId);
    if (!log || log.userId !== user._id) {
      throw new Error("Log not found");
    }

    await ctx.db.delete(args.logId);
  },
});

// Helper to check if a week is in range
function isWeekInRange(weekKey: string, from: string, to?: string): boolean {
  if (weekKey < from) return false;
  if (to && weekKey >= to) return false;
  return true;
}

// Get aggregated stats for charts
export const getStats = query({
  args: {
    period: v.union(v.literal("day"), v.literal("week"), v.literal("month")),
    // Number of periods to look back (e.g., 7 days, 4 weeks, 6 months)
    count: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return { behaviors: [], data: [] };

    const count = args.count ?? (args.period === "day" ? 7 : args.period === "week" ? 4 : 6);

    // Get all behaviors
    const behaviors = await ctx.db
      .query("behaviors")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    // Get all logs for user
    const allLogs = await ctx.db
      .query("behaviorLogs")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    // Get all targets for user
    const allTargets = await ctx.db
      .query("behaviorTargets")
      .withIndex("by_userId_behaviorId", (q) => q.eq("userId", user._id))
      .collect();

    // Generate period keys
    const periodKeys: Array<string> = [];
    const today = new Date();

    if (args.period === "day") {
      for (let i = count - 1; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        periodKeys.push(date.toISOString().split("T")[0]);
      }
    } else if (args.period === "week") {
      for (let i = count - 1; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i * 7);
        periodKeys.push(getWeekKeyFromDateKey(date.toISOString().split("T")[0]));
      }
    } else {
      for (let i = count - 1; i >= 0; i--) {
        const date = new Date(today);
        date.setMonth(date.getMonth() - i);
        periodKeys.push(date.toISOString().substring(0, 7));
      }
    }

    // Get current week key for finding active targets
    const currentWeekKey = getWeekKeyFromDateKey(today.toISOString().split("T")[0]);

    // Helper to find active target for a behavior (using current week)
    const getActiveTarget = (behaviorId: string) => {
      const behaviorTargets = allTargets.filter((t) => t.behaviorId === behaviorId);
      // Find target that's effective for current week
      const validTargets = behaviorTargets.filter((t) =>
        isWeekInRange(currentWeekKey, t.effectiveFromWeekKey, t.effectiveToWeekKey ?? undefined)
      );
      if (validTargets.length === 0) return null;
      return validTargets[validTargets.length - 1];
    };

    // Calculate target points per behavior based on period
    // For month: ~4 weeks of targets, for week: 1 week, for day: 1/7 of week
    const weeksMultiplier = args.period === "month" ? 4 : args.period === "week" ? count : count / 7;

    const behaviorTargetPoints: Record<string, number> = {};
    for (const behavior of behaviors) {
      const target = getActiveTarget(behavior._id);
      if (target) {
        behaviorTargetPoints[behavior._id] = target.targetAmount * target.scorePerUnit * weeksMultiplier;
      } else {
        behaviorTargetPoints[behavior._id] = 0;
      }
    }

    // Aggregate data by period and behavior
    const data = periodKeys.map((periodKey) => {
      const periodData: Record<string, number | string> = { period: periodKey };
      let total = 0;

      for (const behavior of behaviors) {
        const logsForBehavior = allLogs.filter((log) => {
          if (log.behaviorId !== behavior._id) return false;
          if (args.period === "day") return log.dateKey === periodKey;
          if (args.period === "week") return log.weekKey === periodKey;
          return log.monthKey === periodKey;
        });

        const points = logsForBehavior.reduce((sum, log) => sum + log.score, 0);
        periodData[behavior._id] = points;
        total += points;
      }

      periodData.total = total;
      return periodData;
    });

    // Calculate totals per behavior across all periods
    const behaviorTotals = behaviors.map((behavior) => {
      const total = data.reduce(
        (sum, d) => sum + (typeof d[behavior._id] === "number" ? (d[behavior._id] as number) : 0),
        0,
      );
      return {
        ...behavior,
        totalPoints: total,
        targetPoints: behaviorTargetPoints[behavior._id] ?? 0,
      };
    });

    return {
      behaviors: behaviorTotals.sort((a, b) => b.totalPoints - a.totalPoints),
      data,
    };
  },
});

// Get aggregated stats for a date range
export const getStatsForDateRange = query({
  args: {
    startDate: v.string(), // "YYYY-MM-DD" format
    endDate: v.string(), // "YYYY-MM-DD" format
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return { behaviors: [] };

    // Get all behaviors
    const behaviors = await ctx.db
      .query("behaviors")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    // Get all logs for user within the date range
    const allLogs = await ctx.db
      .query("behaviorLogs")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    // Filter logs by date range
    const logsInRange = allLogs.filter(
      (log) => log.dateKey >= args.startDate && log.dateKey <= args.endDate
    );

    // Get all targets for user
    const allTargets = await ctx.db
      .query("behaviorTargets")
      .withIndex("by_userId_behaviorId", (q) => q.eq("userId", user._id))
      .collect();

    // Count days in range and calculate proportion of week
    const startMs = new Date(args.startDate).getTime();
    const endMs = new Date(args.endDate).getTime();
    const daysInRange = Math.ceil((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
    // Prorate weekly target: selectedDays / 7
    const weeksInRange = daysInRange / 7;

    // Use current week for target lookup (compare against current goals)
    const today = new Date();
    const currentWeek = getWeekKeyFromDateKey(today.toISOString().split("T")[0]);

    // Helper to find active target for a behavior
    const getActiveTarget = (behaviorId: string) => {
      const behaviorTargets = allTargets.filter((t) => t.behaviorId === behaviorId);
      // Find target effective for current week (not historical)
      const validTargets = behaviorTargets.filter((t) =>
        isWeekInRange(currentWeek, t.effectiveFromWeekKey, t.effectiveToWeekKey ?? undefined)
      );
      if (validTargets.length === 0) return null;
      return validTargets[validTargets.length - 1];
    };

    // Calculate totals per behavior
    const behaviorTotals = behaviors.map((behavior) => {
      const logsForBehavior = logsInRange.filter((log) => log.behaviorId === behavior._id);
      const totalPoints = logsForBehavior.reduce((sum, log) => sum + log.score, 0);
      const target = getActiveTarget(behavior._id);
      // Scale target by weeks in range
      const targetPoints = target ? Math.round(target.targetAmount * target.scorePerUnit * weeksInRange) : 0;

      return {
        ...behavior,
        totalPoints,
        targetPoints,
      };
    });

    return {
      behaviors: behaviorTotals.sort((a, b) => b.totalPoints - a.totalPoints),
      startDate: args.startDate,
      endDate: args.endDate,
    };
  },
});

// Get aggregated stats with week offset for comparison charts
export const getStatsWithOffset = query({
  args: {
    period: v.union(v.literal("day"), v.literal("week"), v.literal("month")),
    count: v.optional(v.number()),
    weeksOffset: v.number(), // How many weeks back to shift the date range
  },
  handler: async (ctx, args) => {
    const user = await getUser(ctx);
    if (!user) return { behaviors: [], data: [] };

    const count = args.count ?? (args.period === "day" ? 7 : args.period === "week" ? 4 : 6);

    // Get all behaviors
    const behaviors = await ctx.db
      .query("behaviors")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    // Get all logs for user
    const allLogs = await ctx.db
      .query("behaviorLogs")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .collect();

    // Get all targets for user
    const allTargets = await ctx.db
      .query("behaviorTargets")
      .withIndex("by_userId_behaviorId", (q) => q.eq("userId", user._id))
      .collect();

    // Generate period keys - offset by weeksOffset weeks
    const periodKeys: Array<string> = [];
    const today = new Date();
    // Shift the reference date back by weeksOffset weeks
    const referenceDate = new Date(today);
    referenceDate.setDate(referenceDate.getDate() - args.weeksOffset * 7);

    if (args.period === "day") {
      for (let i = count - 1; i >= 0; i--) {
        const date = new Date(referenceDate);
        date.setDate(date.getDate() - i);
        periodKeys.push(date.toISOString().split("T")[0]);
      }
    } else if (args.period === "week") {
      for (let i = count - 1; i >= 0; i--) {
        const date = new Date(referenceDate);
        date.setDate(date.getDate() - i * 7);
        periodKeys.push(getWeekKeyFromDateKey(date.toISOString().split("T")[0]));
      }
    } else {
      for (let i = count - 1; i >= 0; i--) {
        const date = new Date(referenceDate);
        date.setMonth(date.getMonth() - i);
        periodKeys.push(date.toISOString().substring(0, 7));
      }
    }

    // Get the week key for target lookup (from the reference date period)
    const targetWeekKey = getWeekKeyFromDateKey(referenceDate.toISOString().split("T")[0]);

    // Helper to find active target for a behavior at the reference week
    const getActiveTarget = (behaviorId: string) => {
      const behaviorTargets = allTargets.filter((t) => t.behaviorId === behaviorId);
      const validTargets = behaviorTargets.filter((t) =>
        isWeekInRange(targetWeekKey, t.effectiveFromWeekKey, t.effectiveToWeekKey ?? undefined)
      );
      if (validTargets.length === 0) return null;
      return validTargets[validTargets.length - 1];
    };

    // Calculate target points per behavior based on period
    const weeksMultiplier = args.period === "month" ? 4 : args.period === "week" ? count : count / 7;

    const behaviorTargetPoints: Record<string, number> = {};
    for (const behavior of behaviors) {
      const target = getActiveTarget(behavior._id);
      if (target) {
        behaviorTargetPoints[behavior._id] = target.targetAmount * target.scorePerUnit * weeksMultiplier;
      } else {
        behaviorTargetPoints[behavior._id] = 0;
      }
    }

    // Aggregate data by period and behavior
    const data = periodKeys.map((periodKey) => {
      const periodData: Record<string, number | string> = { period: periodKey };
      let total = 0;

      for (const behavior of behaviors) {
        const logsForBehavior = allLogs.filter((log) => {
          if (log.behaviorId !== behavior._id) return false;
          if (args.period === "day") return log.dateKey === periodKey;
          if (args.period === "week") return log.weekKey === periodKey;
          return log.monthKey === periodKey;
        });

        const points = logsForBehavior.reduce((sum, log) => sum + log.score, 0);
        periodData[behavior._id] = points;
        total += points;
      }

      periodData.total = total;
      return periodData;
    });

    // Calculate totals per behavior across all periods
    const behaviorTotals = behaviors.map((behavior) => {
      const total = data.reduce(
        (sum, d) => sum + (typeof d[behavior._id] === "number" ? (d[behavior._id] as number) : 0),
        0,
      );
      return {
        ...behavior,
        totalPoints: total,
        targetPoints: behaviorTargetPoints[behavior._id] ?? 0,
      };
    });

    return {
      behaviors: behaviorTotals.sort((a, b) => b.totalPoints - a.totalPoints),
      data,
    };
  },
});
