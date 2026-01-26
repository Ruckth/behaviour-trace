import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Starter template table (used by myFunctions.ts demo)
  numbers: defineTable({
    value: v.number(),
  }),

  users: defineTable({
    workosUserId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    timezone: v.optional(v.string()), // e.g. "Asia/Bangkok"
    createdAt: v.number(),
  }).index("by_workosUserId", ["workosUserId"]),

  behaviors: defineTable({
    userId: v.id("users"),
    name: v.string(), // e.g. "Gym"
    unitName: v.string(), // e.g. "session", "hour"
    scorePerUnit: v.number(), // current scoring
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_isActive", ["userId", "isActive"]),

  // Weekly targets with history (recommended vs storing on behaviors)
  behaviorTargets: defineTable({
    userId: v.id("users"),
    behaviorId: v.id("behaviors"),

    targetAmount: v.number(), // per week (sessions/hours/etc)

    // snapshot for stable “target points” math
    scorePerUnit: v.number(),

    // ISO week keys: "YYYY-Www" e.g. "2026-W03"
    effectiveFromWeekKey: v.string(),
    effectiveToWeekKey: v.optional(v.string()), // if ended/replaced

    createdAt: v.number(),
  })
    .index("by_userId_behaviorId_from", [
      "userId",
      "behaviorId",
      "effectiveFromWeekKey",
    ])
    .index("by_userId_behaviorId", ["userId", "behaviorId"]),

  behaviorLogs: defineTable({
    userId: v.id("users"),
    behaviorId: v.id("behaviors"),

    // keys based on user local time
    dateKey: v.string(), // "YYYY-MM-DD"
    weekKey: v.string(), // "YYYY-Www"
    monthKey: v.string(), // "YYYY-MM"

    amount: v.number(), // units done
    scorePerUnit: v.number(), // snapshot at time of logging
    score: v.number(), // amount * scorePerUnit

    note: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_weekKey", ["userId", "weekKey"])
    .index("by_userId_monthKey", ["userId", "monthKey"])
    .index("by_userId_behaviorId_weekKey", ["userId", "behaviorId", "weekKey"])
    .index("by_userId_dateKey", ["userId", "dateKey"]),

  outcomes: defineTable({
    userId: v.id("users"),
    name: v.string(), // e.g. "Weight"
    unitName: v.string(), // e.g. "kg"
    direction: v.union(v.literal("up"), v.literal("down")), // what is “better”
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  outcomeValues: defineTable({
    userId: v.id("users"),
    outcomeId: v.id("outcomes"),
    monthKey: v.string(), // "YYYY-MM"
    value: v.number(),
    note: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_userId_monthKey", ["userId", "monthKey"])
    .index("by_userId_outcomeId_monthKey", [
      "userId",
      "outcomeId",
      "monthKey",
    ]),

  // Many-to-many between behaviors and outcomes
  behaviorOutcomeLinks: defineTable({
    userId: v.id("users"),
    behaviorId: v.id("behaviors"),
    outcomeId: v.id("outcomes"),
    weight: v.optional(v.number()), // optional importance
    note: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_userId_behaviorId", ["userId", "behaviorId"])
    .index("by_userId_outcomeId", ["userId", "outcomeId"])
    .index("by_userId_behaviorId_outcomeId", [
      "userId",
      "behaviorId",
      "outcomeId",
    ]),
});