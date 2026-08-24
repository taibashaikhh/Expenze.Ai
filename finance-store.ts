import { useEffect, useState, useCallback } from "react";
import type { CurrencyCode } from "./currency";

export type Category =
  | "Housing" | "Food & Dining" | "Transport" | "Shopping"
  | "Entertainment" | "Health" | "Subscriptions" | "Income" | "Other";

export const CATEGORIES: Category[] = [
  "Housing", "Food & Dining", "Transport", "Shopping",
  "Entertainment", "Health", "Subscriptions", "Income", "Other",
];

export const CATEGORY_ICON: Record<Category, string> = {
  Housing: "🏠", "Food & Dining": "🍽️", Transport: "🚗", Shopping: "🛍️",
  Entertainment: "🎬", Health: "💊", Subscriptions: "📺", Income: "💼", Other: "•",
};

export interface Expense {
  id: string;
  merchant: string;
  amount: number; // negative = expense, positive = income
  category: Category;
  date: string; // ISO
}

export interface Budget {
  id: string;
  category: Category;
  limit: number;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
}

interface State {
  currency: CurrencyCode;
  expenses: Expense[];
  budgets: Budget[];
  goals: Goal[];
}

const KEY = "finflow.state.v1";

function seed(): State {
  const today = new Date();
  const iso = (d: number) => {
    const x = new Date(today);
    x.setDate(today.getDate() - d);
    return x.toISOString();
  };
  return {
    currency: "USD",
    expenses: [
      { id: "1", merchant: "Stripe Payout", amount: 3200, category: "Income", date: iso(1) },
      { id: "2", merchant: "Apple Store", amount: -149, category: "Shopping", date: iso(2) },
      { id: "3", merchant: "Whole Foods", amount: -84.2, category: "Food & Dining", date: iso(3) },
      { id: "4", merchant: "Uber", amount: -22.5, category: "Transport", date: iso(4) },
      { id: "5", merchant: "Netflix", amount: -15.99, category: "Subscriptions", date: iso(5) },
      { id: "6", merchant: "Rent", amount: -1850, category: "Housing", date: iso(6) },
      { id: "7", merchant: "Cloud Coffee", amount: -28.4, category: "Food & Dining", date: iso(7) },
      { id: "8", merchant: "Spotify", amount: -9.99, category: "Subscriptions", date: iso(8) },
      { id: "9", merchant: "Shell Gas", amount: -52, category: "Transport", date: iso(9) },
      { id: "10", merchant: "AMC Theatres", amount: -42, category: "Entertainment", date: iso(10) },
      { id: "11", merchant: "Trader Joe's", amount: -68.3, category: "Food & Dining", date: iso(12) },
      { id: "12", merchant: "Pharmacy", amount: -34, category: "Health", date: iso(14) },
      { id: "13", merchant: "Cloud Coffee", amount: -6.5, category: "Food & Dining", date: iso(15) },
      { id: "14", merchant: "Cloud Coffee", amount: -7.2, category: "Food & Dining", date: iso(16) },
      { id: "15", merchant: "Amazon", amount: -89.99, category: "Shopping", date: iso(18) },
      { id: "16", merchant: "Freelance", amount: 1200, category: "Income", date: iso(20) },
    ],
    budgets: [
      { id: "b1", category: "Housing", limit: 2000 },
      { id: "b2", category: "Food & Dining", limit: 600 },
      { id: "b3", category: "Transport", limit: 250 },
      { id: "b4", category: "Entertainment", limit: 150 },
      { id: "b5", category: "Subscriptions", limit: 80 },
    ],
    goals: [
      { id: "g1", name: "Emergency Fund", target: 10000, saved: 6400 },
      { id: "g2", name: "Tokyo Trip", target: 4500, saved: 1800 },
    ],
  };
}

function load(): State {
  if (typeof window === "undefined") return seed();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seed();
    return JSON.parse(raw) as State;
  } catch {
    return seed();
  }
}

let memory: State | null = null;
const listeners = new Set<() => void>();

function getState(): State {
  if (!memory) memory = load();
  return memory;
}

function setState(next: State) {
  memory = next;
  if (typeof window !== "undefined") {
    localStorage.setItem(KEY, JSON.stringify(next));
  }
  listeners.forEach((l) => l());
}

export function useFinance() {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    // hydrate from localStorage on mount
    memory = load();
    force((n) => n + 1);
    return () => { listeners.delete(fn); };
  }, []);

  const state = getState();

  const setCurrency = useCallback((currency: CurrencyCode) => {
    setState({ ...getState(), currency });
  }, []);

  const addExpense = useCallback((e: Omit<Expense, "id">) => {
    const s = getState();
    setState({ ...s, expenses: [{ ...e, id: crypto.randomUUID() }, ...s.expenses] });
  }, []);

  const deleteExpense = useCallback((id: string) => {
    const s = getState();
    setState({ ...s, expenses: s.expenses.filter((e) => e.id !== id) });
  }, []);

  const upsertBudget = useCallback((b: Omit<Budget, "id"> & { id?: string }) => {
    const s = getState();
    if (b.id) {
      setState({ ...s, budgets: s.budgets.map((x) => x.id === b.id ? { ...x, ...b } as Budget : x) });
    } else {
      setState({ ...s, budgets: [...s.budgets, { ...b, id: crypto.randomUUID() }] });
    }
  }, []);

  const deleteBudget = useCallback((id: string) => {
    const s = getState();
    setState({ ...s, budgets: s.budgets.filter((b) => b.id !== id) });
  }, []);

  const upsertGoal = useCallback((g: Omit<Goal, "id"> & { id?: string }) => {
    const s = getState();
    if (g.id) {
      setState({ ...s, goals: s.goals.map((x) => x.id === g.id ? { ...x, ...g } as Goal : x) });
    } else {
      setState({ ...s, goals: [...s.goals, { ...g, id: crypto.randomUUID() }] });
    }
  }, []);

  const deleteGoal = useCallback((id: string) => {
    const s = getState();
    setState({ ...s, goals: s.goals.filter((g) => g.id !== id) });
  }, []);

  const reset = useCallback(() => { setState(seed()); }, []);

  return { ...state, setCurrency, addExpense, deleteExpense, upsertBudget, deleteBudget, upsertGoal, deleteGoal, reset };
}
