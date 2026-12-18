import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Watch = State["watchlist"][number];
type Tab = "room" | "calendar" | "watch" | "journal" | "me";

const TABS: { key: Tab; label: string; icon: string}[] = [
{ key: "room", label: "房间", icon: "⌂"},
{ key: "calendar", label: "日历", icon: "▦"},
{ key: "watch", label: "自选", icon: "↗"},
{ key: "journal", label: "日记", icon: "✎"},
{ key: "me", label: "我的", icon: "●"},
];

function todayStr(): string {
const d = new Date();
return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtDate(s: string): string {
const d = new Date(`${s}T00:00:00`);
if (Number.isNaN(d.getTime())) return s;
const wk = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][d.getDay()]?? "";
return `${d.getMonth() + 1}月${d.getDate()}日 ${wk}`;
}
function daysUntil(s: string): number {
const a = new Date(`${todayStr()}T00:00:00`).getTime();
const b = new Date(`${s}T00:00:00`).getTime();
return Math.round((b - a) / 86400000);
}
function fmtNum(n: number): string {
return n.toLocaleString("zh-CN", { maximumFractionDigits: 4});
}

const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-base text-[var(--text)] outline-none focus:border-[var(--accent)]";
const labelCls = "block text-sm text-[var(--dim)] mb-1";
const btnPrimary = "rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-[var(--on-accent)] disabled:opacity-50";
const btnGhost = "rounded-full border border-[var(--border)] px-4 py-2 text-sm text-[var(--text)] disabled:opacity-50";
const cardCls = "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4";

function Section({ title, action, children}: { title: string; action?: ReactNode; children: ReactNode}) {
return (
<section className="mt-6">
<div className="mb-3 flex items-center justify-between gap-3">
<h2 className="font-display text-xl font-semibold">{title}</h2>
{action}
</div>
{children}
</section>
);
}

function Sparkline({ prices, height = 56}: { prices: { price: number}[]; height?: number}) {
if (prices.length < 2) {
return <div className="flex items-center justify-center text-sm text-[var(--dim)]" style={{ height}}>再记一个价格点，就能画出走势</div>;
}
const vals = prices.map((p) => p.price);
const min = Math.min(...vals);
const max = Math.max(...vals);
const span = max - min || 1;
const w = 320;
const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * w},${height - 6 - ((v - min) / span) * (height - 12)}`).join(" ");
const up = (vals[vals.length - 1]?? 0) >= (vals[0]?? 0);
const color = up? "var(--accent)": "var(--down)";
return (
<svg viewBox={`0 0 ${w} ${height}`} className="w-full" style={{ height}} role="img" aria-label="价格走势折线">
<polygon points={`0,${height} ${pts} ${w},${height}`} fill={color} opacity="0.14" />
<polyline points={pts} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
</svg>
);
}

function RoomScene({ characterName, mood}: { characterName: string; mood: string}) {
// CSS/SVG 小房间：窗、台灯、交易桌、三块屏幕、角色
return (
<svg viewBox="0 0 360 210" className="w-full" role="img" aria-label={`${characterName || "房间角色"}坐在交易桌前`}>
<rect x="0" y="0" width="360" height="210" rx="18" fill="#101a16" />
<rect x="0" y="158" width="360" height="52" fill="#1a241e" />
{/* 窗 */}
<rect x="18" y="18" width="86" height="104" rx="8" fill="#16241f" stroke="#2a362f" strokeWidth="2" />
<line x1="61" y1="18" x2="61" y2="122" stroke="#2a362f" strokeWidth="2" />
<line x1="18" y1="70" x2="104" y2="70" stroke="#2a362f" strokeWidth="2" />
<circle cx="84" cy="38" r="9" fill="#e8e3d5" opacity="0.85" />
<circle cx="36" cy="44" r="2" fill="#e8e3d5" opacity="0.7" />
<circle cx="48" cy="92" r="2" fill="#e8e3d5" opacity="0.5" />
<circle cx="88" cy="96" r="2" fill="#e8e3d5" opacity="0.6" />
{/* 墙上便签：纪律 */}
<rect x="118" y="22" width="52" height="40" rx="4" fill="#e0a458" opacity="0.9" transform="rotate(-3 144 42)" />
<text x="144" y="40" textAnchor="middle" fontSize="11" fill="#3a2a12" fontWeight="700" transform="rotate(-3 144 42)">纪律</text>
<text x="144" y="55" textAnchor="middle" fontSize="9" fill="#3a2a12" transform="rotate(-3 144 42)">先计划</text>
{/* 屏幕组 */}
<g>
<rect x="196" y="30" width="74" height="52" rx="6" fill="#0c1210" stroke="#2a362f" strokeWidth="2" />
<polyline points="204,68 218,58 230,63 244,48 262,40" fill="none" stroke="#2fbf71" strokeWidth="2.5" strokeLinecap="round" />
<rect x="278" y="38" width="58" height="44" rx="6" fill="#0c1210" stroke="#2a362f" strokeWidth="2" />
<polyline points="284,54 296,60 306,52 318,64 330,58" fill="none" stroke="#e5534b" strokeWidth="2.5" strokeLinecap="round" />
<rect x="226" y="82" width="6" height="14" fill="#2a362f" />
<rect x="300" y="82" width="6" height="14" fill="#2a362f" />
</g>
{/* 台灯暖光 */}
<circle cx="322" cy="118" r="26" fill="#e0a458" opacity="0.16" />
<path d="M310 124 L322 100 L334 124 Z" fill="#e0a458" />
<rect x="320" y="124" width="4" height="22" fill="#8a6a3a" />
{/* 桌子 */}
<rect x="120" y="146" width="224" height="10" rx="3" fill="#4a3826" />
<rect x="134" y="156" width="8" height="34" fill="#3a2c1e" />
<rect x="322" y="156" width="8" height="34" fill="#3a2c1e" />
{/* 键盘与茶杯 */}
<rect x="206" y="136" width="64" height="9" rx="3" fill="#2a362f" />
<rect x="288" y="134" width="14" height="11" rx="2" fill="#e8e3d5" />
<path d="M293 130 q2 -5 0 -9 M299 130 q2 -5 0 -9" stroke="#9aa79e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
{/* 角色 */}
<g>
<ellipse cx="168" cy="196" rx="34" ry="6" fill="#000" opacity="0.3" />
<path d="M138 190 q0 -44 30 -44 q30 0 30 44 Z" fill="#2f6f4f" />
<circle cx="168" cy="112" r="27" fill="#f2d7c4" />
<path d="M141 110 q2 -30 27 -30 q25 0 27 30 q-6 -16 -27 -16 q-21 0 -27 16Z" fill="#3a2c1e" />
<circle cx="158" cy="114" r="2.6" fill="#26201a" />
<circle cx="178" cy="114" r="2.6" fill="#26201a" />
{mood === "焦虑" || mood === "有点急"? (
<path d="M160 128 q8 -5 16 0" stroke="#26201a" strokeWidth="2" fill="none" strokeLinecap="round" />
): (
<path d="M160 125 q8 6 16 0" stroke="#26201a" strokeWidth="2" fill="none" strokeLinecap="round" />
)}
<circle cx="149" cy="122" r="4" fill="#e8a0a0" opacity="0.65" />
<circle cx="187" cy="122" r="4" fill="#e8a0a0" opacity="0.65" />
<path d="M192 156 q26 2 34 -12" stroke="#2f6f4f" strokeWidth="13" fill="none" strokeLinecap="round" />
</g>
{/* 猫 */}
<g>
<ellipse cx="66" cy="188" rx="22" ry="12" fill="#8a7a68" />
<circle cx="84" cy="178" r="10" fill="#8a7a68" />
<path d="M77 171 l-2 -8 l8 4 Z M89 170 l3 -8 l5 7 Z" fill="#8a7a68" />
<circle cx="81" cy="178" r="1.6" fill="#26201a" />
<circle cx="88" cy="178" r="1.6" fill="#26201a" />
<path d="M46 186 q-14 -2 -12 -14" stroke="#8a7a68" strokeWidth="5" fill="none" strokeLinecap="round" />
</g>
</svg>
);
}

export function App() {
const queryClient = useQueryClient();
const [tab, setTab] = useState<Tab>("room");
const [now, setNow] = useState(() => new Date());
const [notice, setNotice] = useState("");
const [showOnboard, setShowOnboard] = useState(false);

useEffect(() => {
const t = setInterval(() => setNow(new Date()), 30000);
return () => clearInterval(t);
}, []);

const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({})});
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});

const data = state.data;
useEffect(() => {
if (data &&!data.profile.onboarded) setShowOnboard(true);
}, [data]);

const mut = <T,>(fn: (args: T) => Promise<unknown>, okMsg?: string) => ({
mutationFn: fn,
onSuccess: () => { invalidate(); if (okMsg) setNotice(okMsg);},
onError: (e: Error) => setNotice(`没保存上：${e.message}`),
});

const saveProfile = useMutation(mut((a: { nickname: string; characterName: string; discipline: string; focus: string}) => api.saveProfile(a), "资料已保存。"));
const loadExamples = useMutation(mut(() => api.loadExamples({}), "示例数据已载入，带标记，可在「我的」一键清空。"));
const clearExamples = useMutation(mut(() => api.clearExamples({}), "示例已清空，你自己的记录不受影响。"));
const addEvent = useMutation(mut((a: Parameters<typeof api.addEvent>[0]) => api.addEvent(a), "事件已加进日历。"));
const updateActual = useMutation(mut((a: { id: number; actual: string}) => api.updateEventActual(a), "公布值已补录。"));
const deleteEvent = useMutation(mut((a: { id: number}) => api.deleteEvent(a), "事件已删除。"));
const addWatch = useMutation(mut((a: Parameters<typeof api.addWatch>[0]) => api.addWatch(a), "自选已添加，去记第一个价格吧。"));
const deleteWatch = useMutation(mut((a: { id: number}) => api.deleteWatch(a), "自选已删除。"));
const addPrice = useMutation(mut((a: Parameters<typeof api.addPrice>[0]) => api.addPrice(a), "价格已记录，走势更新了。"));
const deletePrice = useMutation(mut((a: { id: number}) => api.deletePrice(a)));
const addJournal = useMutation(mut((a: Parameters<typeof api.addJournal>[0]) => api.addJournal(a), "日记已保存，复盘完成。"));
const deleteJournal = useMutation(mut((a: { id: number}) => api.deleteJournal(a), "日记已删除。"));
const addCheckin = useMutation(mut((a: { date: string; mood: string; note: string}) => api.addCheckin(a)));

const today = todayStr();
const derived = useMemo(() => {
if (!data) return null;
const todayEvents = data.events.filter((e) => e.date === today);
const upcoming = data.events.filter((e) => e.date > today).slice(0, 3);
const todayCheckin = data.checkins.find((c) => c.date === today);
const journalWithPnl = data.journal.filter((j) => j.pnl!== null);
const wins = journalWithPnl.filter((j) => (j.pnl?? 0) > 0).length;
const totalPnl = journalWithPnl.reduce((s, j) => s + (j.pnl?? 0), 0);
return { todayEvents, upcoming, todayCheckin, wins, pnlCount: journalWithPnl.length, totalPnl};
}, [data, today]);

if (state.isPending) {
return <div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center text-[var(--dim)]">正在打开交易房间…</div>;
}
if (state.error ||!data ||!derived) {
return (
<div className="min-h-screen bg-[var(--bg)] px-4 py-16 text-center">
<p className="text-[var(--text)]">房间没打开：{state.error? String(state.error): "未知错误"}</p>
<button type="button" className={`${btnPrimary} mt-4`} onClick={() => state.refetch()}>重试</button>
</div>
);
}

const { profile} = data;
const charName = profile.characterName || "小盯";
const hour = now.getHours();
const greeting = hour < 6? "夜深了": hour < 9? "早上好": hour < 12? "上午好": hour < 14? "中午好": hour < 18? "下午好": "晚上好";
const companionLine = derived.todayCheckin
? derived.todayCheckin.mood === "焦虑" || derived.todayCheckin.mood === "有点急"
? "先喝口水。计划外不下单，屏幕不会跑，钱要留住。"
: derived.todayCheckin.mood === "平静"
? "状态不错。按计划来，收盘记得写复盘。"
: "收到你的心情了。今天只做计划内的事。"
: derived.todayEvents.length > 0
? `今天有 ${derived.todayEvents.length} 个经济事件，先看日历再决定动不动。`
: data.watchlist.length === 0
? "自选还空着。加一个你真正关注的标的，手动记价就行，我陪你盯。"
: "今天没有已录的经济事件。记个价、写句计划，就是很好的开盘仪式。";

return (
<div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
<SafeAreaTopScrim backgroundColor="var(--bg)" />
<main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-4">
{notice && (
<div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3 text-sm">
<span>{notice}</span>
<button type="button" aria-label="关闭提示" className="shrink-0 text-[var(--dim)]" onClick={() => setNotice("")}>✕</button>
</div>
)}

{tab === "room" && (
<>
<div className="overflow-hidden rounded-3xl border border-[var(--border)]">
<RoomScene characterName={charName} mood={derived.todayCheckin?.mood?? ""} />
</div>
<div className="mt-4 flex flex-wrap items-end justify-between gap-2">
<div>
<p className="text-sm text-[var(--dim)]">{fmtDate(today)} · {profile.focus || "我的交易房间"}</p>
<h1 className="font-display text-3xl font-bold">{greeting}{profile.nickname? `，${profile.nickname}`: ""}</h1>
</div>
<p className="num text-2xl font-semibold">{String(now.getHours()).padStart(2, "0")}:{String(now.getMinutes()).padStart(2, "0")}</p>
</div>

<div className={`${cardCls} mt-4`}>
<p className="text-sm font-semibold text-[var(--amber)]">{charName} 说</p>
<p className="mt-1 text-base leading-relaxed">{companionLine}</p>
{profile.discipline && <p className="mt-3 border-t border-[var(--border)] pt-3 text-sm text-[var(--dim)]">今日纪律：<span className="text-[var(--text)]">{profile.discipline}</span></p>}
<div className="mt-4">
<p className="mb-2 text-sm text-[var(--dim)]">{derived.todayCheckin? `今日心情：${derived.todayCheckin.mood}（可再选一次更新）`: "开盘前，先报一下心情"}</p>
<div className="flex flex-wrap gap-2">
{["平静", "兴奋", "有点急", "焦虑", "疲惫"].map((m) => (
<button key={m} type="button" aria-label={`心情 ${m}`}
className={`rounded-full px-4 py-2 text-sm ${derived.todayCheckin?.mood === m? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]": "border border-[var(--border)]"}`}
onClick={() => addCheckin.mutate({ date: today, mood: m, note: ""})}>
{m}
</button>
))}
</div>
</div>
</div>

<div className="mt-4 grid grid-cols-3 gap-3 text-center">
<button type="button" className={cardCls} onClick={() => setTab("calendar")} aria-label="查看经济日历">
<p className="num text-2xl font-bold">{derived.todayEvents.length}</p>
<p className="mt-1 text-xs text-[var(--dim)]">今日经济事件</p>
</button>
<button type="button" className={cardCls} onClick={() => setTab("watch")} aria-label="查看自选">
<p className="num text-2xl font-bold">{data.watchlist.length}</p>
<p className="mt-1 text-xs text-[var(--dim)]">自选标的</p>
</button>
<button type="button" className={cardCls} onClick={() => setTab("journal")} aria-label="查看交易日记">
<p className="num text-2xl font-bold">{data.journal.length}</p>
<p className="mt-1 text-xs text-[var(--dim)]">复盘日记</p>
</button>
</div>

<Section title="今日与接下来" action={<button type="button" className={btnGhost} onClick={() => setTab("calendar")}>全部日历</button>}>
{derived.todayEvents.length === 0 && derived.upcoming.length === 0? (
<p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-center text-sm text-[var(--dim)]">
日历还空着。把你关心的 CPI、利率决议、非农等事件手动录进来，公布后补上实际值。
</p>
): (
<ul className="space-y-2">
{[...derived.todayEvents,...derived.upcoming].map((e) => (
<li key={e.id} className={`${cardCls} flex items-center justify-between gap-3!py-3`}>
<div className="min-w-0">
<p className="truncate font-medium">{e.title}</p>
<p className="text-sm text-[var(--dim)]">{fmtDate(e.date)}{e.timeText? ` ${e.timeText}`: ""}{e.region? ` · ${e.region}`: ""}</p>
</div>
<span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${e.date === today? "bg-[var(--amber)] text-[#3a2a12]": "border border-[var(--border)] text-[var(--dim)]"}`}>
{e.date === today? "今天": `${daysUntil(e.date)} 天后`}
</span>
</li>
))}
</ul>
)}
</Section>

<Section title="自选速览" action={<button type="button" className={btnGhost} onClick={() => setTab("watch")}>记价格</button>}>
{data.watchlist.length === 0? (
<p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-center text-sm text-[var(--dim)]">还没有自选。手动记录价格，这里会画出走势。</p>
): (
<ul className="space-y-2">
{data.watchlist.slice(0, 4).map((w) => <WatchRow key={w.id} w={w} />)}
</ul>
)}
</Section>

<p className="mt-8 text-center text-xs leading-relaxed text-[var(--dim)]">
本房间只做记录与复盘：不接券商、不存密钥、不荐股、不预测涨跌。价格均为手动录入。
</p>
</>
)}

{tab === "calendar" && (
<CalendarTab
events={data.events} today={today}
onAdd={(a) => addEvent.mutate(a)}
onActual={(id, actual) => updateActual.mutate({ id, actual})}
onDelete={(id) => deleteEvent.mutate({ id})}
/>
)}

{tab === "watch" && (
<WatchTab
watchlist={data.watchlist} today={today}
onAddWatch={(a) => addWatch.mutate(a)}
onDeleteWatch={(id) => deleteWatch.mutate({ id})}
onAddPrice={(a) => addPrice.mutate(a)}
onDeletePrice={(id) => deletePrice.mutate({ id})}
/>
)}

{tab === "journal" && (
<JournalTab
journal={data.journal} today={today}
stats={{ wins: derived.wins, pnlCount: derived.pnlCount, totalPnl: derived.totalPnl}}
onAdd={(a) => addJournal.mutate(a)}
onDelete={(id) => deleteJournal.mutate({ id})}
/>
)}

{tab === "me" && (
<MeTab
profile={profile}
onSave={(a) => saveProfile.mutate(a)}
onLoadExamples={() => loadExamples.mutate(undefined as never)}
onClearExamples={() => clearExamples.mutate(undefined as never)}
checkins={data.checkins}
/>
)}
</main>

<nav aria-label="主导航" className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border)] bg-[var(--surface)] pb-safe">
<div className="mx-auto grid max-w-3xl grid-cols-5">
{TABS.map((t) => (
<button key={t.key} type="button" aria-label={t.label} aria-current={tab === t.key? "page": undefined}
className={`flex flex-col items-center gap-0.5 py-2.5 text-xs ${tab === t.key? "font-bold text-[var(--accent)]": "text-[var(--dim)]"}`}
onClick={() => setTab(t.key)}>
<span className="text-lg leading-none" aria-hidden="true">{t.icon}</span>
{t.label}
</button>
))}
</div>
</nav>

{showOnboard && (
<OnboardModal
onSave={(a) => { saveProfile.mutate(a); setShowOnboard(false);}}
onExamples={() => { loadExamples.mutate(undefined as never); saveProfile.mutate({ nickname: "", characterName: "", discipline: "", focus: ""}); setShowOnboard(false);}}
onSkip={() => { saveProfile.mutate({ nickname: "", characterName: "", discipline: "", focus: ""}); setShowOnboard(false);}}
/>
)}
</div>
);
}

function WatchRow({ w}: { w: Watch}) {
const last = w.prices[w.prices.length - 1];
const prev = w.prices[w.prices.length - 2];
const chg = last && prev? ((last.price - prev.price) / prev.price) * 100: null;
return (
<li className={`${cardCls} flex items-center justify-between gap-3!py-3`}>
<div className="min-w-0">
<p className="truncate font-medium">{w.name || w.symbol} <span className="text-sm text-[var(--dim)]">{w.symbol}</span></p>
<p className="text-sm text-[var(--dim)]">{last? `${fmtDate(last.date)} 记录`: "还没记价格"}</p>
</div>
<div className="shrink-0 text-right">
<p className="num text-lg font-bold">{last? fmtNum(last.price): "—"}</p>
{chg!== null && (
<p className="num text-sm font-semibold" style={{ color: chg >= 0? "var(--accent)": "var(--down)"}}>
{chg >= 0? "+": ""}{chg.toFixed(2)}%
</p>
)}
</div>
</li>
);
}

function OnboardModal({ onSave, onExamples, onSkip}: {
onSave: (a: { nickname: string; characterName: string; discipline: string; focus: string}) => void;
onExamples: () => void;
onSkip: () => void;
}) {
const [nickname, setNickname] = useState("");
const [characterName, setCharacterName] = useState("");
const [discipline, setDiscipline] = useState("");
const [focus, setFocus] = useState("");
return (
<div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label="欢迎来到交易房间">
<div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
<p className="text-sm text-[var(--dim)]">欢迎来到</p>
<h2 className="font-display mt-1 text-3xl font-bold">交易房间</h2>
<p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
给所有认真复盘的人：经济指标日历、自选手动记价画走势、交易日记，还有一位房间角色陪你守纪律。不接券商、不存密钥、不荐股。先花半分钟填你的信息，之后随时能在「我的」里改。
</p>
<form className="mt-5 space-y-4" onSubmit={(e: FormEvent) => { e.preventDefault(); onSave({ nickname, characterName, discipline, focus});}}>
<div>
<label htmlFor="ob-nick" className={labelCls}>你的昵称</label>
<input id="ob-nick" {...FIELDS.saveProfile.nickname} className={inputCls} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="例如：小林" />
</div>
<div>
<label htmlFor="ob-char" className={labelCls}>房间角色名</label>
<input id="ob-char" {...FIELDS.saveProfile.characterName} className={inputCls} value={characterName} onChange={(e) => setCharacterName(e.target.value)} placeholder="例如：小盯" />
</div>
<div>
<label htmlFor="ob-disc" className={labelCls}>一句话纪律</label>
<input id="ob-disc" {...FIELDS.saveProfile.discipline} className={inputCls} value={discipline} onChange={(e) => setDiscipline(e.target.value)} placeholder="例如：计划外不下单，单笔亏损先写好" />
</div>
<div>
<label htmlFor="ob-focus" className={labelCls}>主要关注</label>
<input id="ob-focus" {...FIELDS.saveProfile.focus} className={inputCls} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="例如：A股指数 + 美股科技" />
</div>
<div className="flex flex-wrap gap-2 pt-1">
<button type="submit" className={btnPrimary}>保存并开始</button>
<button type="button" className={btnGhost} onClick={onExamples}>载入示例数据看看</button>
<button type="button" className={btnGhost} onClick={onSkip}>先逛逛，跳过</button>
</div>
</form>
<p className="mt-4 text-xs leading-relaxed text-[var(--dim)]">示例数据都标着，看懂用法后可在「我的」一键清空，不影响你自己的记录。数据只存在你自己的空间里。</p>
</div>
</div>
);
}

type EventItem = State["events"][number];
function CalendarTab({ events, today, onAdd, onActual, onDelete}: {
events: EventItem[]; today: string;
onAdd: (a: { title: string; date: string; timeText: string; region: string; importance: number; previous: string; forecast: string; actual: string; note: string}) => void;
onActual: (id: number, actual: string) => void;
onDelete: (id: number) => void;
}) {
const [title, setTitle] = useState("");
const [date, setDate] = useState(today);
const [timeText, setTimeText] = useState("");
const [region, setRegion] = useState("");
const [importance, setImportance] = useState(2);
const [previous, setPrevious] = useState("");
const [forecast, setForecast] = useState("");
const [note, setNote] = useState("");
const [error, setError] = useState("");
const [filter, setFilter] = useState<"all" | "upcoming" | "done">("all");
const [actualDraft, setActualDraft] = useState<Record<number, string>>({});

const shown = events.filter((e) => filter === "all"? true: filter === "upcoming"? e.date >= today: e.date < today || e.actual!== "");

const submit = (ev: FormEvent) => {
ev.preventDefault();
if (!title.trim()) { setError("先填事件名称，比如 CPI 同比。"); return;}
if (!date) { setError("请选择日期。"); return;}
setError("");
onAdd({ title: title.trim(), date, timeText, region, importance, previous, forecast, actual: "", note});
setTitle(""); setPrevious(""); setForecast(""); setNote("");
};

return (
<>
<h1 className="font-display text-3xl font-bold">经济指标日历</h1>
<p className="mt-1 text-sm text-[var(--dim)]">手动录入你关心的事件，公布后补上实际值，和预期对照着复盘。</p>

<div className="mt-4 flex gap-2">
{([["all", "全部"], ["upcoming", "未公布"], ["done", "已公布"]] as const).map(([k, label]) => (
<button key={k} type="button" aria-label={`筛选 ${label}`}
className={`rounded-full px-4 py-2 text-sm ${filter === k? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]": "border border-[var(--border)]"}`}
onClick={() => setFilter(k)}>{label}</button>
))}
</div>

{shown.length === 0? (
<p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">这里还没有事件，在下面添加第一条。</p>
): (
<ul className="mt-4 space-y-3">
{shown.map((e) => (
<li key={e.id} className={cardCls}>
<div className="flex items-start justify-between gap-3">
<div className="min-w-0">
<p className="font-semibold">{e.title}</p>
<p className="mt-0.5 text-sm text-[var(--dim)]">
{fmtDate(e.date)}{e.timeText? ` ${e.timeText}`: ""}{e.region? ` · ${e.region}`: ""}
{e.date === today? " · 今天": e.date > today? ` · ${daysUntil(e.date)} 天后`: ""}
</p>
</div>
<span aria-label={`重要程度 ${e.importance} 星`} className="shrink-0 text-[var(--amber)]">{"★".repeat(e.importance)}<span className="text-[var(--border)]">{"★".repeat(3 - e.importance)}</span></span>
</div>
<div className="num mt-3 grid grid-cols-3 gap-2 text-center text-sm">
<div className="rounded-xl bg-[var(--bg)] px-2 py-2"><p className="text-xs text-[var(--dim)]">前值</p><p className="font-semibold">{e.previous || "—"}</p></div>
<div className="rounded-xl bg-[var(--bg)] px-2 py-2"><p className="text-xs text-[var(--dim)]">预期</p><p className="font-semibold">{e.forecast || "—"}</p></div>
<div className="rounded-xl bg-[var(--bg)] px-2 py-2"><p className="text-xs text-[var(--dim)]">实际</p><p className="font-semibold" style={{ color: e.actual? "var(--amber)": undefined}}>{e.actual || "待公布"}</p></div>
</div>
{e.note && <p className="mt-2 text-sm text-[var(--dim)]">{e.note}</p>}
<div className="mt-3 flex flex-wrap items-center gap-2">
<input {...FIELDS.updateEventActual.actual} aria-label={`为 ${e.title} 补录实际值`} className={`${inputCls}!w-36`} placeholder="补录实际值"
value={actualDraft[e.id]?? ""} onChange={(ev) => setActualDraft((d) => ({...d, [e.id]: ev.target.value}))} />
<button type="button" className={btnGhost} aria-label={`保存 ${e.title} 实际值`}
onClick={() => { const v = (actualDraft[e.id]?? "").trim(); if (v) onActual(e.id, v);}}>保存实际值</button>
<button type="button" className="ml-auto text-sm text-[var(--down)]" aria-label={`删除 ${e.title}`} onClick={() => onDelete(e.id)}>删除</button>
</div>
</li>
))}
</ul>
)}

<Section title="添加事件">
<form className={`${cardCls} space-y-3`} onSubmit={submit}>
<div>
<label htmlFor="ev-title" className={labelCls}>事件名称 *</label>
<input id="ev-title" {...FIELDS.addEvent.title} className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：CPI 同比 / 利率决议 / 非农" />
</div>
<div className="grid grid-cols-2 gap-3">
<div>
<label htmlFor="ev-date" className={labelCls}>日期 *</label>
<input id="ev-date" {...FIELDS.addEvent.date} type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
</div>
<div>
<label htmlFor="ev-time" className={labelCls}>时间</label>
<input id="ev-time" {...FIELDS.addEvent.timeText} className={inputCls} value={timeText} onChange={(e) => setTimeText(e.target.value)} placeholder="20:30" />
</div>
<div>
<label htmlFor="ev-region" className={labelCls}>地区</label>
<input id="ev-region" {...FIELDS.addEvent.region} className={inputCls} value={region} onChange={(e) => setRegion(e.target.value)} placeholder="美国 / 中国 / 欧元区" />
</div>
<div>
<span className={labelCls}>重要程度</span>
<div className="flex gap-2">
{[1, 2, 3].map((n) => (
<button key={n} type="button" aria-label={`重要程度 ${n} 星`}
className={`flex-1 rounded-xl px-2 py-2 ${importance === n? "bg-[var(--amber)] font-bold text-[#3a2a12]": "border border-[var(--border)]"}`}
onClick={() => setImportance(n)}>{"★".repeat(n)}</button>
))}
</div>
</div>
<div>
<label htmlFor="ev-prev" className={labelCls}>前值</label>
<input id="ev-prev" {...FIELDS.addEvent.previous} className={inputCls} value={previous} onChange={(e) => setPrevious(e.target.value)} placeholder="2.4%" />
</div>
<div>
<label htmlFor="ev-fore" className={labelCls}>预期</label>
<input id="ev-fore" {...FIELDS.addEvent.forecast} className={inputCls} value={forecast} onChange={(e) => setForecast(e.target.value)} placeholder="2.3%" />
</div>
</div>
<div>
<label htmlFor="ev-note" className={labelCls}>备注 / 应对计划</label>
<input id="ev-note" {...FIELDS.addEvent.note} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="例如：超预期则先减仓观察" />
</div>
{error && <p role="alert" className="text-sm text-[var(--down)]">{error}</p>}
<button type="submit" className={btnPrimary}>加进日历</button>
</form>
</Section>
</>
);
}

function WatchTab({ watchlist, today, onAddWatch, onDeleteWatch, onAddPrice, onDeletePrice}: {
watchlist: Watch[]; today: string;
onAddWatch: (a: { symbol: string; name: string; market: string; note: string}) => void;
onDeleteWatch: (id: number) => void;
onAddPrice: (a: { watchId: number; date: string; price: number; note: string}) => void;
onDeletePrice: (id: number) => void;
}) {
const [symbol, setSymbol] = useState("");
const [name, setName] = useState("");
const [market, setMarket] = useState("");
const [note, setNote] = useState("");
const [error, setError] = useState("");
const [priceDraft, setPriceDraft] = useState<Record<number, string>>({});
const [dateDraft, setDateDraft] = useState<Record<number, string>>({});
const [expanded, setExpanded] = useState<number | null>(null);

const submit = (ev: FormEvent) => {
ev.preventDefault();
if (!symbol.trim()) { setError("先填代码，比如你关注的指数或股票代码。"); return;}
setError("");
onAddWatch({ symbol: symbol.trim(), name, market, note});
setSymbol(""); setName(""); setMarket(""); setNote("");
};

return (
<>
<h1 className="font-display text-3xl font-bold">自选标的</h1>
<p className="mt-1 text-sm text-[var(--dim)]">价格靠手动记录——记下你看到的价，这里画走势、算涨跌。不接行情源，不荐股。</p>

{watchlist.length === 0? (
<p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">还没有自选，在下面添加第一个。</p>
): (
<ul className="mt-4 space-y-3">
{watchlist.map((w) => {
const last = w.prices[w.prices.length - 1];
const first = w.prices[0];
const prev = w.prices[w.prices.length - 2];
const chgDay = last && prev? ((last.price - prev.price) / prev.price) * 100: null;
const chgAll = last && first && w.prices.length > 1? ((last.price - first.price) / first.price) * 100: null;
return (
<li key={w.id} className={cardCls}>
<div className="flex items-start justify-between gap-3">
<div className="min-w-0">
<p className="truncate text-lg font-bold">{w.name || w.symbol}</p>
<p className="text-sm text-[var(--dim)]">{w.symbol}{w.market? ` · ${w.market}`: ""}{w.note? ` · ${w.note}`: ""}</p>
</div>
<div className="shrink-0 text-right">
<p className="num text-2xl font-bold">{last? fmtNum(last.price): "—"}</p>
{chgDay!== null && (
<p className="num text-sm font-semibold" style={{ color: chgDay >= 0? "var(--accent)": "var(--down)"}}>
较上次 {chgDay >= 0? "+": ""}{chgDay.toFixed(2)}%
</p>
)}
</div>
</div>
<div className="mt-2"><Sparkline prices={w.prices} /></div>
<div className="num flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--dim)]">
<span>已记 {w.prices.length} 个价格点</span>
{chgAll!== null && <span>记录以来 {chgAll >= 0? "+": ""}{chgAll.toFixed(2)}%</span>}
{last && <span>最新 {fmtDate(last.date)}</span>}
</div>
<form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(ev: FormEvent) => {
ev.preventDefault();
const v = Number(priceDraft[w.id]);
if (!v || v <= 0) { setError(`给 ${w.symbol} 记价时，价格要填大于 0 的数字。`); return;}
setError("");
onAddPrice({ watchId: w.id, date: dateDraft[w.id] || today, price: v, note: ""});
setPriceDraft((d) => ({...d, [w.id]: ""}));
}}>
<div className="w-36">
<label htmlFor={`price-${w.id}`} className={labelCls}>手动记价</label>
<input id={`price-${w.id}`} {...FIELDS.addPrice.price} className={inputCls} inputMode="decimal" placeholder="例如 3230.5"
value={priceDraft[w.id]?? ""} onChange={(e) => setPriceDraft((d) => ({...d, [w.id]: e.target.value}))} />
</div>
<div className="w-40">
<label htmlFor={`pdate-${w.id}`} className={labelCls}>日期</label>
<input id={`pdate-${w.id}`} {...FIELDS.addPrice.date} type="date" className={inputCls}
value={dateDraft[w.id]?? today} onChange={(e) => setDateDraft((d) => ({...d, [w.id]: e.target.value}))} />
</div>
<button type="submit" className={btnPrimary} aria-label={`记录 ${w.symbol} 价格`}>记录</button>
<button type="button" className={btnGhost} aria-label={`${expanded === w.id? "收起": "展开"} ${w.symbol} 价格明细`}
onClick={() => setExpanded(expanded === w.id? null: w.id)}>
{expanded === w.id? "收起明细": "价格明细"}
</button>
<button type="button" className="ml-auto text-sm text-[var(--down)]" aria-label={`删除自选 ${w.symbol}`} onClick={() => onDeleteWatch(w.id)}>删除标的</button>
</form>
{expanded === w.id && (
<ul className="mt-3 space-y-1 border-t border-[var(--border)] pt-3 text-sm">
{[...w.prices].reverse().map((p) => (
<li key={p.id} className="num flex items-center justify-between gap-3">
<span className="text-[var(--dim)]">{fmtDate(p.date)}{p.note? ` · ${p.note}`: ""}</span>
<span className="font-semibold">{fmtNum(p.price)}</span>
<button type="button" className="text-[var(--down)]" aria-label={`删除 ${fmtDate(p.date)} 的价格记录`} onClick={() => onDeletePrice(p.id)}>删</button>
</li>
))}
{w.prices.length === 0 && <li className="text-[var(--dim)]">还没有价格记录。</li>}
</ul>
)}
</li>
);
})}
</ul>
)}
{error && <p role="alert" className="mt-3 text-sm text-[var(--down)]">{error}</p>}

<Section title="添加自选">
<form className={`${cardCls} space-y-3`} onSubmit={submit}>
<div className="grid grid-cols-2 gap-3">
<div>
<label htmlFor="w-symbol" className={labelCls}>代码 *</label>
<input id="w-symbol" {...FIELDS.addWatch.symbol} className={inputCls} value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="例如 000001" />
</div>
<div>
<label htmlFor="w-name" className={labelCls}>名称</label>
<input id="w-name" {...FIELDS.addWatch.name} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="例如 上证指数" />
</div>
<div>
<label htmlFor="w-market" className={labelCls}>市场</label>
<input id="w-market" {...FIELDS.addWatch.market} className={inputCls} value={market} onChange={(e) => setMarket(e.target.value)} placeholder="A股 / 美股 / 港股" />
</div>
<div>
<label htmlFor="w-note" className={labelCls}>关注理由</label>
<input id="w-note" {...FIELDS.addWatch.note} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="为什么盯它" />
</div>
</div>
<button type="submit" className={btnPrimary}>加入自选</button>
</form>
</Section>
</>
);
}

type JournalItem = State["journal"][number];
function JournalTab({ journal, today, stats, onAdd, onDelete}: {
journal: JournalItem[]; today: string;
stats: { wins: number; pnlCount: number; totalPnl: number};
onAdd: (a: { date: string; symbol: string; direction: "做多" | "做空" | "持有" | "观望"; entryPrice: number | null; exitPrice: number | null; pnl: number | null; emotion: string; plan: string; review: string; lesson: string; rating: number}) => void;
onDelete: (id: number) => void;
}) {
const [date, setDate] = useState(today);
const [symbol, setSymbol] = useState("");
const [direction, setDirection] = useState<"做多" | "做空" | "持有" | "观望">("观望");
const [entry, setEntry] = useState("");
const [exit, setExit] = useState("");
const [pnl, setPnl] = useState("");
const [emotion, setEmotion] = useState("");
const [plan, setPlan] = useState("");
const [review, setReview] = useState("");
const [lesson, setLesson] = useState("");
const [rating, setRating] = useState(3);
const [error, setError] = useState("");

const numOrNull = (s: string) => {
const v = Number(s);
return s.trim()!== "" && Number.isFinite(v)? v: null;
};

const submit = (ev: FormEvent) => {
ev.preventDefault();
if (!symbol.trim()) { setError("先填标的，观望的标的也值得记。"); return;}
setError("");
onAdd({
date, symbol: symbol.trim(), direction,
entryPrice: numOrNull(entry), exitPrice: numOrNull(exit), pnl: numOrNull(pnl),
emotion, plan, review, lesson, rating,
});
setSymbol(""); setEntry(""); setExit(""); setPnl(""); setPlan(""); setReview(""); setLesson("");
};

return (
<>
<h1 className="font-display text-3xl font-bold">交易日记</h1>
<p className="mt-1 text-sm text-[var(--dim)]">计划、执行、复盘、教训——写下来，才算真正交易过。</p>

<div className="mt-4 grid grid-cols-3 gap-3 text-center">
<div className={cardCls}><p className="num text-2xl font-bold">{journal.length}</p><p className="mt-1 text-xs text-[var(--dim)]">日记篇数</p></div>
<div className={cardCls}>
<p className="num text-2xl font-bold">{stats.pnlCount > 0? `${Math.round((stats.wins / stats.pnlCount) * 100)}%`: "—"}</p>
<p className="mt-1 text-xs text-[var(--dim)]">已记盈亏胜率</p>
</div>
<div className={cardCls}>
<p className="num text-2xl font-bold" style={{ color: stats.pnlCount === 0? undefined: stats.totalPnl >= 0? "var(--accent)": "var(--down)"}}>
{stats.pnlCount > 0? `${stats.totalPnl >= 0? "+": ""}${fmtNum(stats.totalPnl)}`: "—"}
</p>
<p className="mt-1 text-xs text-[var(--dim)]">累计已记盈亏</p>
</div>
</div>

{journal.length === 0? (
<p className="mt-4 rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)]">还没有日记。哪怕今天只是观望，也值得记一笔。</p>
): (
<ul className="mt-4 space-y-3">
{journal.map((j) => (
<li key={j.id} className={cardCls}>
<div className="flex items-start justify-between gap-3">
<div className="min-w-0">
<p className="font-semibold">{j.symbol} <span className="ml-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-xs">{j.direction}</span></p>
<p className="mt-0.5 text-sm text-[var(--dim)]">{fmtDate(j.date)}{j.emotion? ` · 当时心情：${j.emotion}`: ""} · 自评 {"★".repeat(j.rating)}</p>
</div>
{j.pnl!== null && (
<p className="num shrink-0 text-lg font-bold" style={{ color: j.pnl >= 0? "var(--accent)": "var(--down)"}}>
{j.pnl >= 0? "+": ""}{fmtNum(j.pnl)}
</p>
)}
</div>
{(j.entryPrice!== null || j.exitPrice!== null) && (
<p className="num mt-2 text-sm text-[var(--dim)]">
{j.entryPrice!== null? `入场 ${fmtNum(j.entryPrice)}`: ""}{j.entryPrice!== null && j.exitPrice!== null? " → ": ""}{j.exitPrice!== null? `离场 ${fmtNum(j.exitPrice)}`: ""}
</p>
)}
{j.plan && <p className="mt-2 text-sm"><span className="text-[var(--dim)]">计划：</span>{j.plan}</p>}
{j.review && <p className="mt-1 text-sm"><span className="text-[var(--dim)]">复盘：</span>{j.review}</p>}
{j.lesson && <p className="mt-1 text-sm text-[var(--amber)]">教训：{j.lesson}</p>}
<button type="button" className="mt-2 text-sm text-[var(--down)]" aria-label={`删除日记 ${j.symbol}`} onClick={() => onDelete(j.id)}>删除这篇</button>
</li>
))}
</ul>
)}

<Section title="写一篇复盘">
<form className={`${cardCls} space-y-3`} onSubmit={submit}>
<div className="grid grid-cols-2 gap-3">
<div>
<label htmlFor="j-date" className={labelCls}>日期</label>
<input id="j-date" {...FIELDS.addJournal.date} type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
</div>
<div>
<label htmlFor="j-symbol" className={labelCls}>标的 *</label>
<input id="j-symbol" {...FIELDS.addJournal.symbol} className={inputCls} value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="指数 / 个股 / 观望对象" />
</div>
</div>
<div>
<span className={labelCls}>方向</span>
<div className="flex flex-wrap gap-2">
{(["做多", "做空", "持有", "观望"] as const).map((d) => (
<button key={d} type="button" aria-label={`方向 ${d}`}
className={`rounded-full px-4 py-2 text-sm ${direction === d? "bg-[var(--accent)] font-semibold text-[var(--on-accent)]": "border border-[var(--border)]"}`}
onClick={() => setDirection(d)}>{d}</button>
))}
</div>
</div>
<div className="grid grid-cols-3 gap-3">
<div>
<label htmlFor="j-entry" className={labelCls}>入场价</label>
<input id="j-entry" {...FIELDS.addJournal.entryPrice} className={inputCls} inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} placeholder="可空" />
</div>
<div>
<label htmlFor="j-exit" className={labelCls}>离场价</label>
<input id="j-exit" {...FIELDS.addJournal.exitPrice} className={inputCls} inputMode="decimal" value={exit} onChange={(e) => setExit(e.target.value)} placeholder="可空" />
</div>
<div>
<label htmlFor="j-pnl" className={labelCls}>盈亏</label>
<input id="j-pnl" {...FIELDS.addJournal.pnl} className={inputCls} inputMode="decimal" value={pnl} onChange={(e) => setPnl(e.target.value)} placeholder="如 -200" />
</div>
</div>
<div>
<label htmlFor="j-emotion" className={labelCls}>当时心情</label>
<input id="j-emotion" {...FIELDS.addJournal.emotion} className={inputCls} value={emotion} onChange={(e) => setEmotion(e.target.value)} placeholder="平静 / 有点急 / FOMO…" />
</div>
<div>
<label htmlFor="j-plan" className={labelCls}>原计划</label>
<textarea id="j-plan" {...FIELDS.addJournal.plan} className={inputCls} rows={2} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="进场理由、仓位、止损写在哪" />
</div>
<div>
<label htmlFor="j-review" className={labelCls}>复盘</label>
<textarea id="j-review" {...FIELDS.addJournal.review} className={inputCls} rows={3} value={review} onChange={(e) => setReview(e.target.value)} placeholder="实际执行和计划差在哪" />
</div>
<div>
<label htmlFor="j-lesson" className={labelCls}>一句话教训</label>
<input id="j-lesson" {...FIELDS.addJournal.lesson} className={inputCls} value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="下次提醒自己的话" />
</div>
<div>
<span className={labelCls}>执行自评</span>
<div className="flex gap-1">
{[1, 2, 3, 4, 5].map((n) => (
<button key={n} type="button" aria-label={`自评 ${n} 星`} className="px-2 text-2xl"
style={{ color: n <= rating? "var(--amber)": "var(--border)"}} onClick={() => setRating(n)}>★</button>
))}
</div>
</div>
{error && <p role="alert" className="text-sm text-[var(--down)]">{error}</p>}
<button type="submit" className={btnPrimary}>保存日记</button>
</form>
</Section>
</>
);
}

function MeTab({ profile, onSave, onLoadExamples, onClearExamples, checkins}: {
profile: State["profile"];
onSave: (a: { nickname: string; characterName: string; discipline: string; focus: string}) => void;
onLoadExamples: () => void;
onClearExamples: () => void;
checkins: State["checkins"];
}) {
const [nickname, setNickname] = useState(profile.nickname);
const [characterName, setCharacterName] = useState(profile.characterName);
const [discipline, setDiscipline] = useState(profile.discipline);
const [focus, setFocus] = useState(profile.focus);
useEffect(() => {
setNickname(profile.nickname); setCharacterName(profile.characterName);
setDiscipline(profile.discipline); setFocus(profile.focus);
}, [profile.nickname, profile.characterName, profile.discipline, profile.focus]);

return (
<>
<h1 className="font-display text-3xl font-bold">我的房间</h1>
<p className="mt-1 text-sm text-[var(--dim)]">资料只存在你自己的空间里，随时可改。</p>

<Section title="我的资料">
<form className={`${cardCls} space-y-3`} onSubmit={(e: FormEvent) => { e.preventDefault(); onSave({ nickname, characterName, discipline, focus});}}>
<div>
<label htmlFor="me-nick" className={labelCls}>昵称</label>
<input id="me-nick" {...FIELDS.saveProfile.nickname} className={inputCls} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="例如：小林" />
</div>
<div>
<label htmlFor="me-char" className={labelCls}>房间角色名</label>
<input id="me-char" {...FIELDS.saveProfile.characterName} className={inputCls} value={characterName} onChange={(e) => setCharacterName(e.target.value)} placeholder="例如：小盯" />
</div>
<div>
<label htmlFor="me-disc" className={labelCls}>一句话纪律</label>
<input id="me-disc" {...FIELDS.saveProfile.discipline} className={inputCls} value={discipline} onChange={(e) => setDiscipline(e.target.value)} placeholder="例如：计划外不下单" />
</div>
<div>
<label htmlFor="me-focus" className={labelCls}>主要关注</label>
<input id="me-focus" {...FIELDS.saveProfile.focus} className={inputCls} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="例如：A股指数 + 美股科技" />
</div>
<button type="submit" className={btnPrimary}>保存资料</button>
</form>
</Section>

<Section title="示例数据">
<div className={cardCls}>
<p className="text-sm leading-relaxed text-[var(--dim)]">示例都标着。载入看看用法，看懂后一键清空，不影响你自己的记录。</p>
<div className="mt-3 flex flex-wrap gap-2">
<button type="button" className={btnGhost} onClick={onLoadExamples}>载入示例数据</button>
<button type="button" className="rounded-full border border-[var(--down)] px-4 py-2 text-sm text-[var(--down)]" onClick={onClearExamples}>一键清空示例</button>
</div>
</div>
</Section>

<Section title="心情打卡记录">
{checkins.length === 0? (
<p className="rounded-2xl border border-dashed border-[var(--border)] p-5 text-center text-sm text-[var(--dim)]">还没有打卡。回房间报一下今日心情。</p>
): (
<ul className="space-y-2">
{checkins.slice(0, 10).map((c) => (
<li key={c.id} className={`${cardCls} flex justify-between!py-3 text-sm`}>
<span className="text-[var(--dim)]">{fmtDate(c.date)}</span>
<span className="font-semibold">{c.mood}</span>
</li>
))}
</ul>
)}
</Section>

<p className="mt-8 text-center text-xs leading-relaxed text-[var(--dim)]">
交易房间只做记录与复盘陪伴：不接券商账户、不保存任何密钥、不荐股、不预测涨跌。投资有风险，决策请独立判断。
</p>
</>
);
}
