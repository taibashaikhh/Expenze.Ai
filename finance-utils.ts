import type { Expense, Budget, Goal, Category } from "./finance-store";

export interface DayBucket { date: string; spend: number; income: number; net: number; }

export function bucketByDay(expenses: Expense[], days = 30): DayBucket[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const out: DayBucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push({ date: d.toISOString().slice(0, 10), spend: 0, income: 0, net: 0 });
  }
  const idx = new Map(out.map((b, i) => [b.date, i]));
  for (const e of expenses) {
    const key = e.date.slice(0, 10);
    const i = idx.get(key);
    if (i == null) continue;
    if (e.amount < 0) out[i].spend += -e.amount;
    else out[i].income += e.amount;
    out[i].net = out[i].income - out[i].spend;
  }
  return out;
}

// Simple linear-regression forecast for next N days of spending
export function forecast(expenses: Expense[], days = 30): { history: DayBucket[]; future: { date: string; predicted: number }[]; total: number } {
  const history = bucketByDay(expenses, days);
  const xs = history.map((_, i) => i);
  const ys = history.map((b) => b.spend);
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - meanX) * (ys[i] - meanY); den += (xs[i] - meanX) ** 2; }
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const future: { date: string; predicted: number }[] = [];
  let total = 0;
  for (let i = 1; i <= days; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const p = Math.max(0, intercept + slope * (n - 1 + i));
    future.push({ date: d.toISOString().slice(0, 10), predicted: p });
    total += p;
  }
  return { history, future, total };
}

export interface Anomaly { expense: Expense; reason: string; severity: "high" | "med"; }

// Anomaly: z-score per category against last 60 days
export function detectAnomalies(expenses: Expense[]): Anomaly[] {
  const sixty = Date.now() - 60 * 86400_000;
  const recent = expenses.filter((e) => e.amount < 0 && new Date(e.date).getTime() >= sixty);
  const byCat = new Map<Category, number[]>();
  for (const e of recent) {
    const arr = byCat.get(e.category) ?? [];
    arr.push(-e.amount);
    byCat.set(e.category, arr);
  }
  const stats = new Map<Category, { mean: number; std: number }>();
  byCat.forEach((arr, cat) => {
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    const std = Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length) || 1;
    stats.set(cat, { mean, std });
  });
  const anomalies: Anomaly[] = [];
  for (const e of recent) {
    const s = stats.get(e.category);
    if (!s || byCat.get(e.category)!.length < 3) continue;
    const z = (-e.amount - s.mean) / s.std;
    if (z >= 2) {
      anomalies.push({
        expense: e,
        reason: `${Math.round(((-e.amount) / s.mean - 1) * 100)}% above your ${e.category} average`,
        severity: z >= 3 ? "high" : "med",
      });
    }
  }
  return anomalies.sort((a, b) => new Date(b.expense.date).getTime() - new Date(a.expense.date).getTime()).slice(0, 5);
}

export function budgetUsage(expenses: Expense[], budget: Budget): number {
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  return expenses
    .filter((e) => e.amount < 0 && e.category === budget.category && new Date(e.date) >= monthStart)
    .reduce((a, b) => a + -b.amount, 0);
}

export function totals(expenses: Expense[]) {
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  let income = 0, spend = 0;
  for (const e of expenses) {
    if (new Date(e.date) < monthStart) continue;
    if (e.amount < 0) spend += -e.amount;
    else income += e.amount;
  }
  return { income, spend, net: income - spend, savingsRate: income > 0 ? (income - spend) / income : 0 };
}

// Health score (0–100): savings rate (40), budget adherence (30), anomaly penalty (15), goal progress (15)
export function healthScore(expenses: Expense[], budgets: Budget[], goals: Goal[]): { score: number; delta: number } {
  const t = totals(expenses);
  const srPart = Math.max(0, Math.min(1, t.savingsRate / 0.3)) * 40;
  const adherence = budgets.length === 0 ? 1 : budgets.reduce((acc, b) => {
    const used = budgetUsage(expenses, b);
    return acc + Math.max(0, Math.min(1, 1 - Math.max(0, used / b.limit - 1)));
  }, 0) / budgets.length;
  const budPart = adherence * 30;
  const anomalyPart = Math.max(0, 15 - detectAnomalies(expenses).length * 3);
  const goalPart = goals.length === 0 ? 15 : (goals.reduce((a, g) => a + Math.min(1, g.saved / g.target), 0) / goals.length) * 15;
  const score = Math.round(srPart + budPart + anomalyPart + goalPart);
  return { score, delta: 2.4 };
}
