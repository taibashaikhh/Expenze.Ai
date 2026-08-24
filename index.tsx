import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { Plus, Trash2, X, ChevronDown, Sparkles, AlertTriangle, Target, Wallet, TrendingUp, Home as HomeIcon, Search, SlidersHorizontal } from "lucide-react";

import { useFinance, CATEGORIES, CATEGORY_ICON, type Category } from "@/lib/finance-store";
import { CURRENCIES, formatMoney, type CurrencyCode } from "@/lib/currency";
import { forecast, detectAnomalies, budgetUsage, totals, healthScore } from "@/lib/finance-utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FinFlow — AI Personal Finance Analyzer" },
      { name: "description", content: "Track expenses, set budgets, forecast spending, and get an AI-powered financial health score." },
    ],
  }),
  component: Dashboard,
});

type Sheet = "expense" | "budget" | "goal" | "currency" | null;

function Dashboard() {
  const fin = useFinance();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<Category | "All">("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const t = useMemo(() => totals(fin.expenses), [fin.expenses]);
  const fc = useMemo(() => forecast(fin.expenses, 30), [fin.expenses]);
  const anomalies = useMemo(() => detectAnomalies(fin.expenses), [fin.expenses]);
  const score = useMemo(() => healthScore(fin.expenses, fin.budgets, fin.goals), [fin.expenses, fin.budgets, fin.goals]);

  const chartData = useMemo(() => {
    const h = fc.history.map((b) => ({ date: b.date.slice(5), value: b.spend, predicted: null as number | null }));
    const f = fc.future.map((b) => ({ date: b.date.slice(5), value: null as number | null, predicted: b.predicted }));
    return [...h, ...f];
  }, [fc]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = dateFrom ? new Date(dateFrom).getTime() : -Infinity;
    const to = dateTo ? new Date(dateTo).getTime() + 86400_000 - 1 : Infinity;
    return fin.expenses.filter((e) => {
      if (filterCat !== "All" && e.category !== filterCat) return false;
      const t = new Date(e.date).getTime();
      if (t < from || t > to) return false;
      if (q && !e.merchant.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [fin.expenses, search, filterCat, dateFrom, dateTo]);

  const c = fin.currency;

  return (
    <div className="min-h-screen bg-bg text-foreground selection:bg-accent/30 pb-28">
      {/* Header */}
      <header className="p-6 flex justify-between items-start">
        <div className="space-y-1">
          <p className="text-xs font-mono text-muted uppercase tracking-widest">Net Worth · This Month</p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground font-mono">{formatMoney(t.net, c)}</h1>
          <p className="text-xs text-muted">
            <span className="text-emerald font-mono">+{formatMoney(t.income, c).replace(/^[+-]?/, "")}</span>
            <span className="mx-1.5">·</span>
            <span className="text-rose font-mono">−{formatMoney(t.spend, c).replace(/^[+-]?/, "")}</span>
          </p>
        </div>
        <HealthRing score={score.score} />
      </header>

      <main className="px-6 space-y-7">
        {/* Currency + Quick KPIs */}
        <section className="grid grid-cols-3 gap-2">
          <button
            onClick={() => setSheet("currency")}
            className="rounded-xl bg-surface border border-border/60 px-3 py-2.5 text-left active:scale-[0.98] transition"
          >
            <p className="text-[10px] font-mono text-muted uppercase">Currency</p>
            <p className="text-sm font-bold mt-0.5 flex items-center gap-1">{c} <ChevronDown size={12} className="text-muted" /></p>
          </button>
          <div className="rounded-xl bg-surface border border-border/60 px-3 py-2.5">
            <p className="text-[10px] font-mono text-muted uppercase">Savings</p>
            <p className="text-sm font-bold mt-0.5 font-mono text-emerald">{(t.savingsRate * 100).toFixed(1)}%</p>
          </div>
          <div className="rounded-xl bg-surface border border-border/60 px-3 py-2.5">
            <p className="text-[10px] font-mono text-muted uppercase">Health</p>
            <p className="text-sm font-bold mt-0.5 font-mono">{score.score}<span className="text-muted text-xs">/100</span></p>
          </div>
        </section>

        {/* AI Insight Card */}
        {anomalies.length > 0 && (
          <section className="p-4 rounded-2xl bg-accent/10 border border-accent/20 relative overflow-hidden">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={12} className="text-accent" />
                <span className="text-[10px] font-mono text-accent uppercase font-bold tracking-wider">AI Anomaly Detected</span>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                <span className="text-foreground font-medium">{anomalies[0].expense.merchant}</span>
                {" — "}{anomalies[0].reason}. <span className="text-muted">({formatMoney(anomalies[0].expense.amount, c)})</span>
              </p>
            </div>
            <div className="absolute -right-4 -bottom-4 size-24 bg-accent/10 rounded-full blur-2xl"></div>
          </section>
        )}

        {/* Forecast Chart */}
        <section className="space-y-3">
          <div className="flex justify-between items-end">
            <h2 className="text-xs font-mono text-muted uppercase">30-Day Spend Forecast</h2>
            <span className="text-xs text-accent font-mono">~{formatMoney(fc.total, c, { compact: true })} est.</span>
          </div>
          <div className="h-40 w-full bg-surface rounded-2xl border border-border/60 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="histG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#475569" stopOpacity={0.6} />
                    <stop offset="100%" stopColor="#475569" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="predG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.8} />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" hide />
                <YAxis hide />
                <Tooltip
                  contentStyle={{ background: "#16161a", border: "1px solid #2a2a32", borderRadius: 8, fontSize: 11 }}
                  labelStyle={{ color: "#9ca3af", fontFamily: "Space Mono" }}
                  formatter={(v) => v == null ? "—" : formatMoney(Number(v), c)}
                />
                <ReferenceLine x={chartData[29]?.date} stroke="#2a2a32" strokeDasharray="2 2" />
                <Area type="monotone" dataKey="value" stroke="#94a3b8" fill="url(#histG)" strokeWidth={1.5} />
                <Area type="monotone" dataKey="predicted" stroke="#8b5cf6" fill="url(#predG)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Budgets */}
        <section className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xs font-mono text-muted uppercase">Active Budgets</h2>
            <button onClick={() => setSheet("budget")} className="text-[11px] text-accent font-mono uppercase tracking-wider">+ New</button>
          </div>
          {fin.budgets.length === 0 && <Empty text="No budgets yet" />}
          {fin.budgets.map((b) => {
            const used = budgetUsage(fin.expenses, b);
            const pct = Math.min(100, (used / b.limit) * 100);
            const over = used > b.limit;
            return (
              <div key={b.id} className="space-y-2 group">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-300 flex items-center gap-2">
                    <span className="text-base">{CATEGORY_ICON[b.category]}</span>{b.category}
                  </span>
                  <span className="text-foreground font-mono text-xs">
                    {formatMoney(used, c, { compact: true })} <span className="text-muted">/ {formatMoney(b.limit, c, { compact: true })}</span>
                    <button onClick={() => fin.deleteBudget(b.id)} className="ml-2 text-muted opacity-0 group-hover:opacity-100 transition">
                      <Trash2 size={11} />
                    </button>
                  </span>
                </div>
                <div className="h-1.5 w-full bg-surface rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${over ? "bg-rose" : pct > 80 ? "bg-amber" : "bg-emerald"}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </section>

        {/* Goals */}
        <section className="space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="text-xs font-mono text-muted uppercase">Savings Goals</h2>
            <button onClick={() => setSheet("goal")} className="text-[11px] text-accent font-mono uppercase tracking-wider">+ New</button>
          </div>
          {fin.goals.length === 0 && <Empty text="No goals yet" />}
          <div className="grid grid-cols-1 gap-3">
            {fin.goals.map((g) => {
              const pct = Math.min(100, (g.saved / g.target) * 100);
              return (
                <div key={g.id} className="p-4 rounded-xl bg-surface border border-border/60 group">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="text-sm font-medium text-foreground">{g.name}</p>
                      <p className="text-[11px] text-muted font-mono mt-0.5">
                        {formatMoney(g.saved, c, { compact: true })} of {formatMoney(g.target, c, { compact: true })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono text-accent">{pct.toFixed(0)}%</span>
                      <button onClick={() => fin.deleteGoal(g.id)} className="text-muted opacity-0 group-hover:opacity-100 transition">
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                  <div className="h-1 w-full bg-bg rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Anomalies feed */}
        {anomalies.length > 1 && (
          <section className="space-y-3">
            <h2 className="text-xs font-mono text-muted uppercase">All Anomalies</h2>
            <div className="space-y-2">
              {anomalies.slice(1).map((a) => (
                <div key={a.expense.id} className="flex items-start gap-3 p-3 rounded-xl bg-surface/50 border border-border/40">
                  <AlertTriangle size={14} className={a.severity === "high" ? "text-rose mt-0.5" : "text-amber mt-0.5"} />
                  <div className="flex-1">
                    <p className="text-sm text-foreground">{a.expense.merchant}</p>
                    <p className="text-[11px] text-muted">{a.reason}</p>
                  </div>
                  <span className="text-xs font-mono text-foreground">{formatMoney(a.expense.amount, c)}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Transactions */}
        <section className="space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="text-xs font-mono text-muted uppercase">Latest Transactions</h2>
            <button
              onClick={() => setShowFilters((s) => !s)}
              className={`text-[11px] font-mono uppercase tracking-wider flex items-center gap-1 ${showFilters || filterCat !== "All" || dateFrom || dateTo ? "text-accent" : "text-muted"}`}
            >
              <SlidersHorizontal size={11} /> Filters
            </button>
          </div>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search merchant…"
              className="w-full bg-surface/50 border border-border/40 rounded-xl pl-9 pr-3 py-2.5 text-sm placeholder:text-muted focus:outline-none focus:border-accent transition"
            />
          </div>

          {showFilters && (
            <div className="p-3 rounded-xl bg-surface/50 border border-border/40 space-y-3">
              <div>
                <label className="text-[10px] font-mono text-muted uppercase tracking-wider mb-1.5 block">Category</label>
                <div className="flex flex-wrap gap-1.5">
                  {(["All", ...CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setFilterCat(cat as Category | "All")}
                      className={`text-[11px] px-2.5 py-1 rounded-full border font-mono transition ${
                        filterCat === cat ? "bg-accent text-foreground border-accent" : "bg-bg border-border/60 text-muted hover:text-foreground"
                      }`}
                    >
                      {cat === "All" ? "All" : `${CATEGORY_ICON[cat as Category]} ${cat}`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-mono text-muted uppercase tracking-wider mb-1.5 block">From</label>
                  <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-full bg-bg border border-border/60 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-accent" />
                </div>
                <div>
                  <label className="text-[10px] font-mono text-muted uppercase tracking-wider mb-1.5 block">To</label>
                  <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-full bg-bg border border-border/60 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-accent" />
                </div>
              </div>
              {(filterCat !== "All" || dateFrom || dateTo || search) && (
                <button
                  onClick={() => { setFilterCat("All"); setDateFrom(""); setDateTo(""); setSearch(""); }}
                  className="text-[11px] text-accent font-mono uppercase tracking-wider"
                >
                  Clear all
                </button>
              )}
            </div>
          )}

          <p className="text-[10px] font-mono text-muted">{filteredExpenses.length} result{filteredExpenses.length === 1 ? "" : "s"}</p>

          <div className="space-y-2">
            {filteredExpenses.length === 0 && <Empty text="No transactions match your filters" />}
            {filteredExpenses.slice(0, 50).map((e) => (
              <div key={e.id} className="flex items-center justify-between p-3 rounded-xl bg-surface/50 border border-border/40 group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="size-10 bg-surface-2 rounded-lg grid place-items-center text-lg shrink-0">{CATEGORY_ICON[e.category]}</div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{e.merchant}</p>
                    <p className="text-[10px] text-muted">{new Date(e.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {e.category}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`font-mono text-sm ${e.amount >= 0 ? "text-emerald" : "text-foreground"}`}>
                    {formatMoney(e.amount, c, { sign: true })}
                  </span>
                  <button onClick={() => fin.deleteExpense(e.id)} className="text-muted opacity-0 group-hover:opacity-100 transition">
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 h-20 bg-bg/85 backdrop-blur-xl border-t border-border/60 px-8 flex justify-between items-center max-w-2xl mx-auto">
        <NavBtn active icon={<HomeIcon size={16} />} label="Home" />
        <NavBtn icon={<TrendingUp size={16} />} label="Trends" />
        <button
          onClick={() => setSheet("expense")}
          className="size-12 bg-accent rounded-2xl flex items-center justify-center -translate-y-6 shadow-2xl shadow-accent/30 active:scale-95 transition"
          aria-label="Add expense"
        >
          <Plus size={20} className="text-foreground" />
        </button>
        <NavBtn icon={<Target size={16} />} label="Goals" onClick={() => setSheet("goal")} />
        <NavBtn icon={<Wallet size={16} />} label="Budget" onClick={() => setSheet("budget")} />
      </nav>

      {/* Sheets */}
      {sheet === "expense" && <AddExpenseSheet onClose={() => setSheet(null)} />}
      {sheet === "budget" && <AddBudgetSheet onClose={() => setSheet(null)} />}
      {sheet === "goal" && <AddGoalSheet onClose={() => setSheet(null)} />}
      {sheet === "currency" && <CurrencySheet onClose={() => setSheet(null)} />}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-xs text-muted font-mono py-2">{text}</p>;
}

function NavBtn({ active, icon, label, onClick }: { active?: boolean; icon: React.ReactNode; label: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} className={`flex flex-col items-center gap-1 ${active ? "text-accent" : "text-muted"}`}>
      {icon}
      <span className="text-[10px] font-mono uppercase font-bold tracking-tighter">{label}</span>
    </button>
  );
}

function HealthRing({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, score));
  const dash = (pct / 100) * 125.6;
  const color = score >= 75 ? "#10b981" : score >= 50 ? "#f59e0b" : "#f43f5e";
  return (
    <div className="relative size-14">
      <svg viewBox="0 0 48 48" className="rotate-[-90deg]">
        <circle cx="24" cy="24" r="20" fill="none" stroke="#2a2a32" strokeWidth="3" />
        <circle cx="24" cy="24" r="20" fill="none" stroke={color} strokeWidth="3" strokeDasharray={`${dash} 125.6`} strokeLinecap="round" />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-xs font-mono font-bold" style={{ color }}>{score}</span>
      </div>
    </div>
  );
}

/* ---------------- Sheets ---------------- */

function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-surface border-t border-border rounded-t-3xl p-6 pb-10 animate-in slide-in-from-bottom-4 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} className="size-8 rounded-full bg-surface-2 grid place-items-center"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputCls = "w-full bg-bg border border-border rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-accent transition";
const labelCls = "text-[10px] font-mono text-muted uppercase tracking-wider mb-1.5 block";
const btnCls = "w-full bg-accent text-foreground font-medium rounded-lg py-3 text-sm active:scale-[0.98] transition";

function AddExpenseSheet({ onClose }: { onClose: () => void }) {
  const fin = useFinance();
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<Category>("Food & Dining");
  const [isIncome, setIsIncome] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseFloat(amount);
    if (!merchant || isNaN(n) || n <= 0) return;
    fin.addExpense({
      merchant,
      amount: isIncome ? n : -n,
      category: isIncome ? "Income" : category,
      date: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <Sheet title="Add Transaction" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setIsIncome(false)} className={`py-2.5 rounded-lg text-sm font-medium border ${!isIncome ? "bg-rose/10 border-rose text-rose" : "bg-surface-2 border-border text-muted"}`}>Expense</button>
          <button type="button" onClick={() => setIsIncome(true)} className={`py-2.5 rounded-lg text-sm font-medium border ${isIncome ? "bg-emerald/10 border-emerald text-emerald" : "bg-surface-2 border-border text-muted"}`}>Income</button>
        </div>
        <div>
          <label className={labelCls}>Merchant</label>
          <input className={inputCls} value={merchant} onChange={(e) => setMerchant(e.target.value)} placeholder="e.g. Starbucks" autoFocus />
        </div>
        <div>
          <label className={labelCls}>Amount ({CURRENCIES[fin.currency].symbol})</label>
          <input className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" inputMode="decimal" />
        </div>
        {!isIncome && (
          <div>
            <label className={labelCls}>Category</label>
            <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
              {CATEGORIES.filter((c) => c !== "Income").map((c) => <option key={c} value={c}>{CATEGORY_ICON[c]} {c}</option>)}
            </select>
          </div>
        )}
        <button type="submit" className={btnCls}>Add Transaction</button>
      </form>
    </Sheet>
  );
}

function AddBudgetSheet({ onClose }: { onClose: () => void }) {
  const fin = useFinance();
  const [category, setCategory] = useState<Category>("Food & Dining");
  const [limit, setLimit] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseFloat(limit);
    if (isNaN(n) || n <= 0) return;
    const existing = fin.budgets.find((b) => b.category === category);
    fin.upsertBudget({ id: existing?.id, category, limit: n });
    onClose();
  };

  return (
    <Sheet title="Set Budget" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={labelCls}>Category</label>
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.filter((c) => c !== "Income").map((c) => <option key={c} value={c}>{CATEGORY_ICON[c]} {c}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Monthly Limit ({CURRENCIES[fin.currency].symbol})</label>
          <input className={inputCls} value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="500" inputMode="decimal" />
        </div>
        <button type="submit" className={btnCls}>Save Budget</button>
      </form>
    </Sheet>
  );
}

function AddGoalSheet({ onClose }: { onClose: () => void }) {
  const fin = useFinance();
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = parseFloat(target);
    const s = parseFloat(saved || "0");
    if (!name || isNaN(t) || t <= 0) return;
    fin.upsertGoal({ name, target: t, saved: isNaN(s) ? 0 : s });
    onClose();
  };

  return (
    <Sheet title="New Savings Goal" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className={labelCls}>Name</label>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tokyo Trip" autoFocus />
        </div>
        <div>
          <label className={labelCls}>Target ({CURRENCIES[fin.currency].symbol})</label>
          <input className={inputCls} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="5000" inputMode="decimal" />
        </div>
        <div>
          <label className={labelCls}>Already Saved</label>
          <input className={inputCls} value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0" inputMode="decimal" />
        </div>
        <button type="submit" className={btnCls}>Create Goal</button>
      </form>
    </Sheet>
  );
}

function CurrencySheet({ onClose }: { onClose: () => void }) {
  const fin = useFinance();
  return (
    <Sheet title="Display Currency" onClose={onClose}>
      <div className="space-y-1">
        {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => {
          const meta = CURRENCIES[code];
          const active = fin.currency === code;
          return (
            <button
              key={code}
              onClick={() => { fin.setCurrency(code); onClose(); }}
              className={`w-full flex items-center justify-between p-3 rounded-lg border transition ${active ? "bg-accent/10 border-accent" : "border-border/40 hover:bg-surface-2"}`}
            >
              <div className="flex items-center gap-3">
                <span className="size-10 grid place-items-center bg-surface-2 rounded-lg font-mono text-sm">{meta.symbol}</span>
                <div className="text-left">
                  <p className="text-sm font-medium">{code}</p>
                  <p className="text-[11px] text-muted">{meta.label}</p>
                </div>
              </div>
              {active && <span className="text-[10px] font-mono text-accent uppercase">Active</span>}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
