"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronDown, PlayCircle } from "lucide-react";
import { useGuide } from "@/store/guide";
import { guidesFor, isMuted, setMuted, stepsFor } from "@/lib/guide/content";
import { useAuth } from "@/store/auth";
import { Badge, Button, Card, PageHeader } from "@/components/ui";

type Role = "ADMIN" | "MANAGER" | "ACCOUNTANT" | "KITCHEN" | "WAITER";
const ROLE_TEXT: Record<string, string> = { ADMIN: "the owner: you decide on approvals and see everything", MANAGER: "a manager: you run stock, recipes and stocktakes; the owner approves money and corrections", ACCOUNTANT: "the accountant: you can read the numbers, nothing is editable", KITCHEN: "kitchen staff: you work the queue and record usage and wastage", WAITER: "a waiter: you take orders and see your own tickets" };

interface Block { key: string; n: number; title: string; roles: Role[]; what: string; read: string; act?: string; wide?: boolean }
// Mirrors what the server puts in each role's dashboard (backend/src/lib/restaurantReports.ts → dashboardFor). Keep in step when the dashboard changes.
const BLOCKS: Block[] = [
  { key: "approvals", n: 1, title: "Waiting for your decision", roles: ["ADMIN"], wide: true, what: "Everything that needs the owner: stock corrections, refund requests, orders cancelled after cooking started, and stocktakes ready to approve.", read: "Each row is a count. A number above zero means someone is waiting for you.", act: "Click a row to open that queue. The bell in the top bar lists the same items and lets you approve in one tap." },
  { key: "sales", n: 2, title: "Sales", roles: ["ADMIN", "MANAGER", "ACCOUNTANT"], wide: true, what: "Money taken in the chosen period: sales, discounts, refunds, net sales, free meals and average ticket, with a chart by day and by hour.", read: "Net sales is sales minus discounts and refunds. Dishes still being prepared are not counted until they are served.", act: "Change the period with the days selector at the top right." },
  { key: "mine", n: 3, title: "My tickets / my entries", roles: ["WAITER", "KITCHEN"], what: "Only your own work: for a waiter, the orders they took and what was served; for kitchen, usage and wastage they recorded today and requests still waiting for the owner.", read: "You never see other people's money.", act: "Open Stock to record usage or wastage, or Orders for your tickets." },
  { key: "operations", n: 4, title: "Kitchen speed and team", roles: ["ADMIN", "MANAGER", "KITCHEN"], what: "How fast orders are made (average time from order to ready), the queue right now, and for owner and manager the sales per waiter with cancellations and discounts.", read: "A long average or a growing queue means the kitchen is behind. A waiter with many cancellations or discounts is worth a conversation.", act: "Kitchen: open Kitchen to work the queue." },
  { key: "stock", n: 5, title: "Stock", roles: ["ADMIN", "MANAGER", "ACCOUNTANT", "KITCHEN"], what: "The health of the restaurant's own stock: a bar split into in stock, running low and out, three counters, and the items that need attention with their photo and quantity.", read: "Red is out of stock. Amber is at or below the “low at” level you set for that item. Owner, manager and accountant also see the stock value; items without a cost are counted separately.", act: "Open stock to record usage or wastage, ask for a correction, or set the low level." },
  { key: "losses", n: 6, title: "Wastage and losses", roles: ["ADMIN", "MANAGER", "ACCOUNTANT"], what: "Value lost to wastage, spoilage, expiry and damage in the period, how many entries were flagged, and the share of what was used.", read: "A rising share is the early warning. Flagged entries are large losses or ones without a photo.", act: "Open Stock reports for the breakdown by reason, product and person." },
  { key: "transfers", n: 7, title: "Deliveries from the warehouse", roles: ["ADMIN", "MANAGER", "ACCOUNTANT"], what: "Goods the warehouse has dispatched that have not been fully counted in: how many, how long they have been out, and open differences (short, damaged, wrong item).", read: "Overdue means dispatched several days ago and still not counted in.", act: "Open Warehouse transfers to count a delivery in or follow a difference." },
  { key: "incoming", n: 8, title: "Delivery on the way", roles: ["KITCHEN"], what: "How many warehouse deliveries are waiting to be counted in.", read: "Stock only rises when you count the goods in, and only by what you confirm is good.", act: "Open Warehouse transfers and count what actually arrived." },
  { key: "assigned", n: 9, title: "Stocktakes for you", roles: ["KITCHEN", "MANAGER", "ADMIN"], what: "Counts you have been asked to do.", read: "In a blind count you will not see the system quantity.", act: "Open the stocktake and enter what you count." },
  { key: "patterns", n: 10, title: "Unusual patterns", roles: ["ADMIN", "MANAGER"], what: "Things that look off: items used far more than usual, and the same item corrected again and again.", read: "A pattern is a prompt to check, not proof of anything.", act: "Open Stock reports → Unusual patterns." },
];

const Bar = ({ w = "w-full" }: { w?: string }) => <span className={`block h-1.5 rounded-full bg-gray-200 ${w}`} />;
function Pin({ n, on }: { n: number; on: boolean }) { return <span className={`absolute -left-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold shadow ${on ? "bg-brand-700 text-white" : "bg-ink text-white"}`}>{n}</span>; }

function Mini({ b, active, onPick }: { b: Block; active: string | null; onPick: (k: string) => void }) {
  const on = active === b.key;
  const body: Record<string, ReactNode> = {
    approvals: <div className="space-y-1.5"><div className="flex justify-between"><Bar w="w-1/3" /><span className="rounded bg-error/20 px-1.5 text-[10px] font-bold text-error">3</span></div><div className="flex justify-between"><Bar w="w-2/5" /><span className="rounded bg-error/20 px-1.5 text-[10px] font-bold text-error">1</span></div></div>,
    sales: <div className="flex h-12 items-end gap-1">{[30, 55, 40, 70, 50, 85, 60].map((h, i) => <span key={i} className="flex-1 rounded-t bg-brand-600/70" style={{ height: `${h}%` }} />)}</div>,
    mine: <div className="grid grid-cols-3 gap-1.5">{[0, 1, 2].map((i) => <div key={i} className="rounded bg-surface-low p-1.5"><Bar w="w-2/3" /><span className="mt-1 block h-3 w-1/2 rounded bg-gray-300" /></div>)}</div>,
    operations: <div className="space-y-1.5"><Bar w="w-3/4" /><Bar w="w-1/2" /><div className="flex h-5 items-end gap-1">{[40, 80, 55].map((h, i) => <span key={i} className="flex-1 rounded-t bg-brand-600/60" style={{ height: `${h}%` }} />)}</div></div>,
    stock: <div><div className="mb-2 flex h-2.5 overflow-hidden rounded-full"><span className="w-3/5 bg-brand-600" /><span className="w-1/4 bg-amber-500" /><span className="w-[15%] bg-error" /></div><div className="grid grid-cols-3 gap-1.5 text-center text-[9px] text-gray-500"><span>In stock</span><span>Low</span><span>Out</span></div></div>,
    losses: <div className="space-y-1.5"><span className="block h-4 w-1/3 rounded bg-error/30" /><Bar /><Bar w="w-2/3" /></div>,
    transfers: <div className="space-y-1.5"><div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" /><Bar w="w-1/2" /></div><div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-error" /><Bar w="w-1/3" /></div></div>,
    incoming: <div className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" /><Bar w="w-1/2" /></div>,
    assigned: <div className="space-y-1.5"><Bar w="w-2/3" /><Bar w="w-1/2" /></div>,
    patterns: <div className="space-y-1.5"><Bar /><Bar w="w-5/6" /><Bar w="w-1/2" /></div>,
  };
  return (
    <button onClick={() => onPick(b.key)} className={`relative rounded-xl border bg-white p-3 text-left transition ${b.wide ? "sm:col-span-2" : ""} ${on ? "border-brand-600 ring-2 ring-brand-600/30" : "border-gray-200 hover:border-gray-300"}`} aria-pressed={on} aria-label={`${b.n}. ${b.title}`}>
      <Pin n={b.n} on={on} /><p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-gray-500">{b.title}</p>{body[b.key]}
    </button>
  );
}

const TOPICS: { title: string; who?: Role[]; body: ReactNode }[] = [
  { title: "Record usage or wastage", who: ["ADMIN", "MANAGER", "KITCHEN"], body: <><p>Stock → find the item → the minus icon (usage) or the bin icon (wastage).</p><ul className="mt-2 list-disc space-y-1 pl-5"><li>Usage is what you used outside of a recipe. Dishes made from a recipe take their ingredients off automatically.</li><li>Wastage needs a reason. Large losses need a photo; the app tells you when.</li><li>Pressing the button twice never records it twice.</li></ul></> },
  { title: "Correct a wrong quantity", body: <><p>Nobody edits a quantity directly, so the history always adds up.</p><ul className="mt-2 list-disc space-y-1 pl-5"><li><b>Kitchen and manager:</b> use “Ask for a correction”, give a reason of at least 10 characters. The owner is notified and decides.</li><li><b>Owner:</b> approve from the bell or Adjustment requests, or correct directly with the scale icon. Corrections you enter yourself are shown on your dashboard so they stay visible.</li><li>A mistaken entry is fixed with a reversal in Movement history, never deleted.</li></ul></> },
  { title: "Count a delivery in", who: ["ADMIN", "MANAGER", "KITCHEN"], body: <><p>Warehouse transfers → “Count in” on a delivery that is on the way.</p><ul className="mt-2 list-disc space-y-1 pl-5"><li>Enter what arrived as good, damaged or wrong item. Anything short or extra becomes a difference with your reason and photo.</li><li>Your stock rises by the good quantity only. The warehouse stock is a separate record and is not changed by this.</li><li>You can count in parts as boxes arrive; press “Final” on the last part.</li></ul></> },
  { title: "Run a stocktake", who: ["ADMIN", "MANAGER", "KITCHEN"], body: <><p>Stocktakes → Start (owner or manager) → choose items, who counts, and whether it is blind.</p><ul className="mt-2 list-disc space-y-1 pl-5"><li>Counters enter what they find. In a blind count the system quantity is hidden.</li><li>Every difference needs an explanation before it is sent. Big differences need the owner’s approval; once approved the history is permanent.</li></ul></> },
  { title: "Recipes and what gets used", who: ["ADMIN", "MANAGER", "ACCOUNTANT"], body: <><p>Recipes → Set up on a dish → choose how it uses stock:</p><ul className="mt-2 list-disc space-y-1 pl-5"><li><b>By recipe:</b> ingredients per portion; grams and kilograms convert automatically.</li><li><b>Direct:</b> one stock item per portion sold (a bottled drink).</li><li><b>Not tracked:</b> nothing changes when it is sold.</li></ul><p className="mt-2">Saving a recipe creates a new version. Old orders keep the recipe they were made with, and ingredients come off once per order, when the order reaches the stage set in Settings.</p></> },
  { title: "Cancel, discount or refund an order", body: <><ul className="list-disc space-y-1 pl-5"><li>Cancelling always asks for a reason. If the kitchen had started, the owner is asked to review it, and the ingredients are <b>not</b> put back automatically.</li><li>Managers can give discounts up to the limit in Settings. Larger discounts and free meals are the owner’s call.</li><li>A refund is requested on a served order and the owner approves it. Nobody approves their own request.</li></ul></> },
  { title: "The public menu screen", body: <><p>Guests (and you on the tablet or phone) see the menu with sections at the top and category pills beneath. That header stays put while the dishes scroll under it. Tap a pill to jump to a group, the magnifier to search, and the flags to switch English and Italian.</p></> },
];

// columns: Owner, Manager, Kitchen, Waiter, Accountant
const MATRIX: string[][] = [
  ["Approve corrections, refunds, cancellation reviews, big stock differences", "Yes", "No", "No", "No", "No"],
  ["Set up products, recipes, stocktakes", "Yes", "Yes", "No", "No", "No"],
  ["Record usage and wastage", "Yes", "Yes", "Yes", "No", "No"],
  ["Ask for a correction", "Yes", "Yes", "Yes", "No", "No"],
  ["Count in a delivery", "Yes", "Yes", "Yes", "No", "No"],
  ["Count in a stocktake", "Yes", "Yes", "If assigned", "No", "No"],
  ["Discount", "Yes", "Up to limit", "No", "No", "No"],
  ["Reports and money figures", "Full", "Full", "Limited, no money", "None", "Read only"],
];

export default function Guide() {
  const { me } = useAuth(); const role = (me!.role as Role); const [active, setActive] = useState<string | null>(null); const [openT, setOpenT] = useState<number | null>(0);
  const mine = BLOCKS.filter((b) => b.roles.includes(role)); const sel = mine.find((b) => b.key === active) ?? null;
  const topics = TOPICS.filter((t) => !t.who || t.who.includes(role));
  const router = useRouter(); const ask = useGuide((s) => s.ask); const ctx = { role: me!.role, policy: me!.policy };
  const tours = guidesFor(ctx).filter((g) => g.route !== "/welcome");
  const [off, setOff] = useState(() => { try { return isMuted(localStorage, me!.id); } catch { return false; } });
  return (<>
    <PageHeader title="Guide" sub={`You are signed in as ${ROLE_TEXT[role] ?? role.toLowerCase()}. This guide only describes what your role can do.`}
      actions={<><Button variant="ghost" onClick={() => router.push("/admin/?tour=1")}>Tour the dashboard</Button><Button onClick={() => ask("/welcome")}><PlayCircle className="h-4 w-4" />Welcome tour</Button></>} />

    <h2 className="mb-2 text-lg font-bold">Guided tours</h2>
    <Card className="mb-3 p-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={off} onChange={(e) => { setOff(e.target.checked); try { setMuted(localStorage, me!.id, e.target.checked); } catch { /* ignore */ } }} />Don’t open tours automatically on a page’s first visit (the ? button still works)</label></Card>
    <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tours.map((g) => (
        <Card key={g.route} className="flex flex-col p-4">
          <h3 className="font-semibold">{g.title}</h3><p className="mt-1 flex-1 text-sm text-ink-variant">{g.summary}</p><p className="mt-2 text-xs text-outline">{stepsFor(g, ctx).length} steps</p>
          <Button size="sm" variant="ghost" className="mt-3 self-start" onClick={() => router.push(`${g.route}/?tour=1`)}>Show me</Button>
        </Card>))}
    </div>

    <Card className="mb-6 p-5">
      <h2 className="text-lg font-bold">Your dashboard, explained</h2>
      <p className="mb-4 text-sm text-ink-variant">This is a sketch of your dashboard. Tap a numbered block to see what it shows, how to read it and what to do next. The real dashboard shows the same blocks with live numbers.</p>
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="rounded-2xl border border-gray-200 bg-surface p-3">
            <div className="mb-3 flex items-center justify-between rounded-xl bg-white px-3 py-2 shadow-card">
              <span className="text-sm font-bold">Overview</span>
              <span className="flex items-center gap-2"><span className="rounded-lg border border-gray-200 px-2 py-0.5 text-[11px] text-gray-500">Last 30 days ▾</span><span className="relative"><Bell className="h-4 w-4 text-gray-600" />{(role === "ADMIN" || role === "MANAGER" || role === "KITCHEN") && <span className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-error text-[8px] font-bold text-white">2</span>}</span></span>
            </div>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">{mine.map((b) => <Mini key={b.key} b={b} active={active} onPick={(k) => setActive(k === active ? null : k)} />)}</div>
          </div>
        </div>
        <div className="lg:col-span-2">
          {sel ? (
            <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4">
              <p className="mb-1 flex items-center gap-2 font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-xs text-white">{sel.n}</span>{sel.title}</p>
              <p className="mt-2 text-sm"><b>What it shows.</b> {sel.what}</p><p className="mt-2 text-sm"><b>How to read it.</b> {sel.read}</p>{sel.act && <p className="mt-2 text-sm"><b>What to do.</b> {sel.act}</p>}
            </div>
          ) : (
            <ol className="space-y-1.5">{mine.map((b) => <li key={b.key}><button onClick={() => setActive(b.key)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-surface-low"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{b.n}</span>{b.title}</button></li>)}</ol>
          )}
          <div className="mt-4 rounded-xl bg-surface-low p-3 text-sm"><p className="mb-1 flex items-center gap-2 font-semibold"><Bell className="h-4 w-4" />The bell</p><p className="text-ink-variant">{role === "ADMIN" ? "The red number is how many decisions are waiting for you. Open it to approve a correction or refund in one tap, or to review it first." : role === "WAITER" ? "Waiters have no approvals. Your tickets are on the Floor screen." : "The bell lists what is waiting for you: deliveries to count in, stocktakes assigned to you, and the owner’s answer to your requests."}</p></div>
        </div>
      </div>
    </Card>

    <h2 className="mb-2 text-lg font-bold">How do I…</h2>
    <div className="mb-6 space-y-2">{topics.map((t, i) => (
      <Card key={t.title} className="overflow-hidden">
        <button onClick={() => setOpenT(openT === i ? null : i)} className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold" aria-expanded={openT === i}>{t.title}<ChevronDown className={`h-4 w-4 transition ${openT === i ? "rotate-180" : ""}`} /></button>
        {openT === i && <div className="border-t border-gray-100 px-5 py-4 text-sm text-ink-variant">{t.body}</div>}
      </Card>))}</div>

    <h2 className="mb-2 text-lg font-bold">Who can do what</h2>
    <Card className="mb-6 overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-surface-low text-left text-xs text-outline"><tr><th className="p-3">Action</th>{["Owner", "Manager", "Kitchen", "Waiter", "Accountant"].map((h) => <th key={h} className="p-3 text-center">{h}</th>)}</tr></thead><tbody>
      {MATRIX.map((r) => <tr key={r[0]} className="border-t border-gray-100"><td className="p-3 font-medium">{r[0]}</td>{r.slice(1).map((v, i) => <td key={i} className="p-3 text-center">{v === "Yes" || v === "Full" ? <Badge tone="green">{v}</Badge> : v === "No" || v === "None" ? <span className="text-outline">{v}</span> : <Badge tone="amber">{v}</Badge>}</td>)}</tr>)}
    </tbody></table></Card>
    <p className="text-xs text-outline">Warehouse and restaurant stock are separate records. A delivery links them only through the count you confirm, and nothing is ever copied automatically. Looking for the warehouse side? That app has its own guide. <Link href="/admin/" className="underline">Back to the dashboard</Link></p>
  </>);
}
