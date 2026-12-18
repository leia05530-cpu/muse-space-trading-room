import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profile = sqliteTable("profile", {
  id: integer("id").primaryKey(),
  nickname: text("nickname").notNull().default(""),
  characterName: text("character_name").notNull().default(""),
  discipline: text("discipline").notNull().default(""),
  focus: text("focus").notNull().default(""),
  onboarded: integer("onboarded").notNull().default(0),
});

export const econEvents = sqliteTable("econ_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  date: text("date").notNull(),
  timeText: text("time_text").notNull().default(""),
  region: text("region").notNull().default(""),
  importance: integer("importance").notNull().default(2),
  previous: text("previous").notNull().default(""),
  forecast: text("forecast").notNull().default(""),
  actual: text("actual").notNull().default(""),
  note: text("note").notNull().default(""),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const watchlist = sqliteTable("watchlist", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  symbol: text("symbol").notNull(),
  name: text("name").notNull().default(""),
  market: text("market").notNull().default(""),
  note: text("note").notNull().default(""),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const pricePoints = sqliteTable("price_points", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  watchId: integer("watch_id").notNull(),
  date: text("date").notNull(),
  price: real("price").notNull(),
  note: text("note").notNull().default(""),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const journal = sqliteTable("journal", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  symbol: text("symbol").notNull(),
  direction: text("direction").notNull().default("观望"),
  entryPrice: real("entry_price"),
  exitPrice: real("exit_price"),
  pnl: real("pnl"),
  emotion: text("emotion").notNull().default(""),
  plan: text("plan").notNull().default(""),
  review: text("review").notNull().default(""),
  lesson: text("lesson").notNull().default(""),
  rating: integer("rating").notNull().default(3),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const checkins = sqliteTable("checkins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(),
  mood: text("mood").notNull(),
  note: text("note").notNull().default(""),
  isExample: integer("is_example").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
