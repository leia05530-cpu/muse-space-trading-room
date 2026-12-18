import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const ok = z.object({ ok: z.literal(true)});
const idReq = z.object({ id: z.number().int().positive()});

function dayOffset(days: number): string {
const d = new Date();
d.setDate(d.getDate() + days);
const y = d.getFullYear();
const m = String(d.getMonth() + 1).padStart(2, "0");
const dd = String(d.getDate()).padStart(2, "0");
return `${y}-${m}-${dd}`;
}

async function ensureProfile(ctx: Ctx) {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.profile).limit(1);
if (rows[0]) return rows[0];
const [row] = await db.insert(schema.profile).values({ id: 1}).returning();
return row?? { id: 1, nickname: "", characterName: "", discipline: "", focus: "", onboarded: 0};
}

export const Actions = {
getState: defineAction({
description: "读取交易房间全部数据：资料、经济事件、自选与价格点、交易日记、心情打卡。",
request: z.object({}),
response: z.object({
profile: z.object({
nickname: z.string(), characterName: z.string(), discipline: z.string(),
focus: z.string(), onboarded: z.boolean(),
}),
events: z.array(z.object({
id: z.number(), title: z.string(), date: z.string(), timeText: z.string(),
region: z.string(), importance: z.number(), previous: z.string(),
forecast: z.string(), actual: z.string(), note: z.string(), isExample: z.boolean(),
})),
watchlist: z.array(z.object({
id: z.number(), symbol: z.string(), name: z.string(), market: z.string(),
note: z.string(), isExample: z.boolean(),
prices: z.array(z.object({ id: z.number(), date: z.string(), price: z.number(), note: z.string()})),
})),
journal: z.array(z.object({
id: z.number(), date: z.string(), symbol: z.string(), direction: z.string(),
entryPrice: z.number().nullable(), exitPrice: z.number().nullable(), pnl: z.number().nullable(),
emotion: z.string(), plan: z.string(), review: z.string(), lesson: z.string(),
rating: z.number(), isExample: z.boolean(),
})),
checkins: z.array(z.object({
id: z.number(), date: z.string(), mood: z.string(), note: z.string(), isExample: z.boolean(),
})),
}),
async handler(ctx) {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
const events = await db.select().from(schema.econEvents).orderBy(asc(schema.econEvents.date), asc(schema.econEvents.id));
const watches = await db.select().from(schema.watchlist).orderBy(asc(schema.watchlist.id));
const prices = await db.select().from(schema.pricePoints).orderBy(asc(schema.pricePoints.date), asc(schema.pricePoints.id));
const journalRows = await db.select().from(schema.journal).orderBy(desc(schema.journal.date), desc(schema.journal.id));
const checkinRows = await db.select().from(schema.checkins).orderBy(desc(schema.checkins.id)).limit(30);
return {
profile: {
nickname: p.nickname, characterName: p.characterName, discipline: p.discipline,
focus: p.focus, onboarded: p.onboarded === 1,
},
events: events.map((e) => ({...e, isExample: e.isExample === 1, createdAt: undefined})).map(({ createdAt: _c,...rest}) => rest),
watchlist: watches.map((w) => ({
id: w.id, symbol: w.symbol, name: w.name, market: w.market, note: w.note,
isExample: w.isExample === 1,
prices: prices.filter((pp) => pp.watchId === w.id).map((pp) => ({ id: pp.id, date: pp.date, price: pp.price, note: pp.note})),
})),
journal: journalRows.map((j) => ({
id: j.id, date: j.date, symbol: j.symbol, direction: j.direction,
entryPrice: j.entryPrice, exitPrice: j.exitPrice, pnl: j.pnl, emotion: j.emotion,
plan: j.plan, review: j.review, lesson: j.lesson, rating: j.rating, isExample: j.isExample === 1,
})),
checkins: checkinRows.map((c) => ({ id: c.id, date: c.date, mood: c.mood, note: c.note, isExample: c.isExample === 1})),
};
},
}),

saveProfile: defineAction({
description: "保存用户资料：昵称、房间角色名、一句话纪律、关注市场，并标记已完成首次引导。",
request: z.object({
nickname: z.string().max(40).default(""),
characterName: z.string().max(40).default(""),
discipline: z.string().max(120).default(""),
focus: z.string().max(80).default(""),
}),
response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
await db.update(schema.profile).set({...args, onboarded: 1}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
return { ok: true};
},
}),

addEvent: defineAction({
description: "新增一条经济指标日历事件（手动录入）。",
request: z.object({
title: z.string().trim().min(1, "请填写事件名称").max(120),
date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择日期"),
timeText: z.string().max(20).default(""),
region: z.string().max(30).default(""),
importance: z.number().int().min(1).max(3).default(2),
previous: z.string().max(40).default(""),
forecast: z.string().max(40).default(""),
actual: z.string().max(40).default(""),
note: z.string().max(300).default(""),
}),
response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().insert(schema.econEvents).values(args);
ctx.invalidateQueries();
return { ok: true};
},
}),

updateEventActual: defineAction({
description: "为经济事件补录公布值（实际值）。",
request: z.object({ id: z.number().int().positive(), actual: z.string().max(40)}),
response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().update(schema.econEvents).set({ actual: args.actual}).where(eq(schema.econEvents.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

deleteEvent: defineAction({
description: "删除一条经济事件。",
request: idReq, response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().delete(schema.econEvents).where(eq(schema.econEvents.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

addWatch: defineAction({
description: "新增一个自选标的（仅手动记录，不接行情源）。",
request: z.object({
symbol: z.string().trim().min(1, "请填写代码").max(30),
name: z.string().max(60).default(""),
market: z.string().max(30).default(""),
note: z.string().max(200).default(""),
}),
response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().insert(schema.watchlist).values(args);
ctx.invalidateQueries();
return { ok: true};
},
}),

deleteWatch: defineAction({
description: "删除自选标的及其全部价格记录。",
request: idReq, response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
const db = ctx.db<typeof schema>();
await db.batch([
db.delete(schema.pricePoints).where(eq(schema.pricePoints.watchId, args.id)),
db.delete(schema.watchlist).where(eq(schema.watchlist.id, args.id)),
]);
ctx.invalidateQueries();
return { ok: true};
},
}),

addPrice: defineAction({
description: "为自选标的手动记录一个价格点，用于画走势。",
request: z.object({
watchId: z.number().int().positive(),
date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择日期"),
price: z.number().positive("价格要大于 0"),
note: z.string().max(120).default(""),
}),
response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().insert(schema.pricePoints).values(args);
ctx.invalidateQueries();
return { ok: true};
},
}),

deletePrice: defineAction({
description: "删除一个价格记录点。",
request: idReq, response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().delete(schema.pricePoints).where(eq(schema.pricePoints.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

addJournal: defineAction({
description: "新增一条交易日记（含计划、复盘、教训与自评）。",
request: z.object({
date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择日期"),
symbol: z.string().trim().min(1, "请填写标的").max(60),
direction: z.enum(["做多", "做空", "持有", "观望"]).default("观望"),
entryPrice: z.number().positive().nullable().default(null),
exitPrice: z.number().positive().nullable().default(null),
pnl: z.number().nullable().default(null),
emotion: z.string().max(30).default(""),
plan: z.string().max(600).default(""),
review: z.string().max(1000).default(""),
lesson: z.string().max(400).default(""),
rating: z.number().int().min(1).max(5).default(3),
}),
response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().insert(schema.journal).values(args);
ctx.invalidateQueries();
return { ok: true};
},
}),

deleteJournal: defineAction({
description: "删除一条交易日记。",
request: idReq, response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().delete(schema.journal).where(eq(schema.journal.id, args.id));
ctx.invalidateQueries();
return { ok: true};
},
}),

addCheckin: defineAction({
description: "记录今日心情打卡，房间角色会据此陪伴回应。",
request: z.object({
date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
mood: z.string().trim().min(1).max(20),
note: z.string().max(200).default(""),
}),
response: ok,
async handler(ctx, args): Promise<z.infer<typeof ok>> {
await ctx.db<typeof schema>().insert(schema.checkins).values(args);
ctx.invalidateQueries();
return { ok: true};
},
}),

loadExamples: defineAction({
description: "载入带标记的演示数据（经济事件、自选价格、日记），可一键清空。",
request: z.object({}), response: ok,
async handler(ctx): Promise<z.infer<typeof ok>> {
const db = ctx.db<typeof schema>();
const existing = await db.select().from(schema.econEvents).where(eq(schema.econEvents.isExample, 1)).limit(1);
if (existing.length > 0) return { ok: true};
await db.insert(schema.econEvents).values([
{ title: "CPI 同比", date: dayOffset(1), timeText: "20:30", region: "美国", importance: 3, previous: "2.4%", forecast: "2.3%", actual: "", note: "示例：公布后在卡片上补录实际值。", isExample: 1},
{ title: "央行利率决议", date: dayOffset(3), timeText: "02:00", region: "美国", importance: 3, previous: "—", forecast: "维持不变", actual: "", note: "示例：重要事件前先写好应对计划。", isExample: 1},
{ title: "非农就业人数", date: dayOffset(6), timeText: "20:30", region: "美国", importance: 3, previous: "—", forecast: "—", actual: "", note: "", isExample: 1},
{ title: "制造业 PMI", date: dayOffset(-2), timeText: "09:30", region: "中国", importance: 2, previous: "49.8", forecast: "50.1", actual: "50.3", note: "示例：已公布，可对比预期。", isExample: 1},
]);
const [w1] = await db.insert(schema.watchlist).values({ symbol: "EXAMPLE-A", name: "指数 A", market: "示例市场", note: "示例标的，手动记价画走势。", isExample: 1}).returning();
const [w2] = await db.insert(schema.watchlist).values({ symbol: "EXAMPLE-B", name: "个股 B", market: "示例市场", note: "", isExample: 1}).returning();
if (w1) {
await db.insert(schema.pricePoints).values(
[3120, 3155, 3138, 3180, 3205, 3192, 3230].map((price, i) => ({
watchId: w1.id, date: dayOffset(i - 6), price, note: i === 6? "示例最新价": "", isExample: 1,
})),
);
}
if (w2) {
await db.insert(schema.pricePoints).values(
[48.2, 47.6, 49.1, 50.4, 49.8].map((price, i) => ({
watchId: w2.id, date: dayOffset(i - 4), price, note: "", isExample: 1,
})),
);
}
await db.insert(schema.journal).values([
{ date: dayOffset(-1), symbol: "指数 A", direction: "做多", entryPrice: 3180, exitPrice: 3230, pnl: 500, emotion: "平静", plan: "示例计划：回踩支撑分批，止损写在计划里。", review: "示例复盘：按计划执行，没追高。", lesson: "计划写下来，执行就稳一半。", rating: 4, isExample: 1},
{ date: dayOffset(-3), symbol: "个股 B", direction: "观望", entryPrice: null, exitPrice: null, pnl: null, emotion: "有点急", plan: "示例：没到买点，观望也是一种仓位。", review: "忍住了没追，值得记录。", lesson: "空仓不丢人，乱动才亏钱。", rating: 5, isExample: 1},
]);
ctx.invalidateQueries();
return { ok: true};
},
}),

clearExamples: defineAction({
description: "一键清空全部数据，不影响用户自己的记录。",
request: z.object({}), response: ok,
async handler(ctx): Promise<z.infer<typeof ok>> {
const db = ctx.db<typeof schema>();
await db.batch([
db.delete(schema.pricePoints).where(eq(schema.pricePoints.isExample, 1)),
db.delete(schema.watchlist).where(eq(schema.watchlist.isExample, 1)),
db.delete(schema.econEvents).where(eq(schema.econEvents.isExample, 1)),
db.delete(schema.journal).where(eq(schema.journal.isExample, 1)),
db.delete(schema.checkins).where(eq(schema.checkins.isExample, 1)),
]);
ctx.invalidateQueries();
return { ok: true};
},
}),
} satisfies ActionsModule;
