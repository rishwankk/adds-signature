"use client";

import React, { useMemo, useState } from "react";
import {
  IndianRupee,
  Receipt,
  TrendingUp,
  CupSoda,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Printer,
  Banknote,
  Smartphone,
  CreditCard,
  Loader2,
  Search,
  X,
  AlertCircle,
  Phone,
  Trash2,
} from "lucide-react";
import type { Order, PaymentMethod, ShopSettings } from "@/types/pos";
import { formatINR } from "@/lib/pos-data";
import { printBrowserReceipt } from "@/lib/receipt";

type DateFilter = "today" | "week" | "month" | "all";

interface SalesPanelProps {
  orders: Order[];
  loading: boolean;
  dataSource: "supabase" | "local";
  dbError?: string | null;
  onRefresh: () => Promise<void>;
  onDeleteOrder?: (id: string) => Promise<{ error?: string }>;
  onPrintBluetooth?: (order: Order) => Promise<void>;
  printerConnected?: boolean;
  shopSettings?: ShopSettings;
}

const FILTER_OPTIONS: { id: DateFilter; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "Last 7 Days" },
  { id: "month", label: "This Month" },
  { id: "all", label: "All Time" },
];

export default function SalesPanel({
  orders,
  loading,
  dataSource,
  dbError,
  onRefresh,
  onDeleteOrder,
  onPrintBluetooth,
  printerConnected = false,
  shopSettings,
}: SalesPanelProps) {
  const [dateFilter, setDateFilter] = useState<DateFilter>("today");
  const [search, setSearch] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const q = search.trim().toLowerCase();

    return orders.filter((order) => {
      const ts = new Date(order.created_at).getTime();
      let matchesDate = true;
      if (dateFilter === "today") matchesDate = ts >= startOfToday;
      else if (dateFilter === "week") matchesDate = ts >= sevenDaysAgo;
      else if (dateFilter === "month") matchesDate = ts >= startOfMonth;

      const matchesSearch =
        !q ||
        order.order_number.toLowerCase().includes(q) ||
        order.payment_method.toLowerCase().includes(q) ||
        (order.customer_phone ?? "").toLowerCase().includes(q) ||
        (order.items ?? []).some((it) => it.product_name.toLowerCase().includes(q));

      return matchesDate && matchesSearch;
    });
  }, [orders, dateFilter, search]);

  const stats = useMemo(() => {
    const totalSales = filteredOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalBills = filteredOrders.length;
    const avgBill = totalBills > 0 ? totalSales / totalBills : 0;
    const itemsSold = filteredOrders.reduce(
      (s, o) => s + (o.items ?? []).reduce((isum, it) => isum + Number(it.quantity || 0), 0),
      0
    );

    const byPayment: Record<PaymentMethod, { amount: number; count: number }> = {
      Cash: { amount: 0, count: 0 },
      UPI: { amount: 0, count: 0 },
      Card: { amount: 0, count: 0 },
    };

    const productMap = new Map<string, { name: string; qty: number; revenue: number }>();

    filteredOrders.forEach((order) => {
      const pm = order.payment_method in byPayment ? order.payment_method : "Cash";
      byPayment[pm].amount += Number(order.total || 0);
      byPayment[pm].count += 1;

      (order.items ?? []).forEach((it) => {
        const existing = productMap.get(it.product_name) ?? {
          name: it.product_name,
          qty: 0,
          revenue: 0,
        };
        existing.qty += Number(it.quantity || 0);
        existing.revenue += Number(it.line_total || 0);
        productMap.set(it.product_name, existing);
      });
    });

    const topItems = Array.from(productMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return { totalSales, totalBills, avgBill, itemsSold, byPayment, topItems };
  }, [filteredOrders]);

  async function handleRefresh() {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  }

  const maxTopQty = stats.topItems[0]?.qty || 1;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Total Sales &amp; Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track revenue, payment modes &amp; past bills
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {(dataSource === "local" || dbError) && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900">
          <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold">Not synced across devices (Local Only):</span>{" "}
            {dbError ||
              "Supabase environment variables are missing or invalid on this host. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY and redeploy."}
          </div>
        </div>
      )}

      {/* Date Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = dateFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDateFilter(opt.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                active
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-slate-900 text-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-300 text-xs font-semibold">
            <span>Total Sales</span>
            <div className="h-7 w-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
            {formatINR(stats.totalSales)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Bills</span>
            <div className="h-7 w-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
              <Receipt className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {stats.totalBills}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Average Bill</span>
            <div className="h-7 w-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {formatINR(stats.avgBill)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Items Sold</span>
            <div className="h-7 w-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <CupSoda className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {stats.itemsSold}
          </p>
        </div>
      </div>

      {/* Payment Breakdown & Top Selling Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-sm font-bold text-slate-900">Payment Breakdown</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  key: "Cash",
                  icon: Banknote,
                  color: "text-emerald-700 bg-emerald-50/80 border-emerald-200",
                  bar: "bg-emerald-500",
                },
                {
                  key: "UPI",
                  icon: Smartphone,
                  color: "text-sky-700 bg-sky-50/80 border-sky-200",
                  bar: "bg-sky-500",
                },
                {
                  key: "Card",
                  icon: CreditCard,
                  color: "text-violet-700 bg-violet-50/80 border-violet-200",
                  bar: "bg-violet-500",
                },
              ] as const
            ).map(({ key, icon: Icon, color, bar }) => {
              const pct =
                stats.totalSales > 0
                  ? Math.round((stats.byPayment[key].amount / stats.totalSales) * 100)
                  : 0;
              return (
                <div key={key} className={`rounded-2xl border p-3.5 ${color}`}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5" />
                      {key}
                    </span>
                    <span className="opacity-80">{pct}%</span>
                  </div>
                  <p className="mt-1.5 text-lg font-extrabold">
                    {formatINR(stats.byPayment[key].amount)}
                  </p>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-white/70 overflow-hidden">
                    <div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1.5 text-[11px] opacity-80">
                    {stats.byPayment[key].count}{" "}
                    {stats.byPayment[key].count === 1 ? "bill" : "bills"}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-sm font-bold text-slate-900">Top Selling Items</h2>
          {stats.topItems.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No sales in this period yet.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.topItems.map((item, idx) => {
                const widthPct = Math.max(8, Math.round((item.qty / maxTopQty) * 100));
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="h-5 w-5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-semibold text-slate-800 truncate">{item.name}</span>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className="text-xs text-slate-500 mr-2">{item.qty} sold</span>
                        <span className="font-bold text-slate-900">{formatINR(item.revenue)}</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Order History */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">
            Recent Bills ({filteredOrders.length})
          </h2>
          <div className="relative sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill #, mobile or item..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs outline-none focus:border-slate-900 focus:bg-white transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-slate-500 gap-2 text-sm">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading sales...</span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">
            No bills found for this filter.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredOrders.map((order) => {
              const expanded = expandedOrderId === order.id;
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/50 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedOrderId(expanded ? null : order.id)}
                    className="w-full flex items-center justify-between gap-3 p-3.5 text-left hover:bg-slate-100/70 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs sm:text-sm font-bold text-slate-900">
                          {order.order_number}
                        </span>
                        <span className="rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {order.payment_method}
                        </span>
                        {order.customer_phone && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                            <Phone className="h-3 w-3" />
                            {order.customer_phone}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {new Date(order.created_at).toLocaleString()} •{" "}
                        {(order.items ?? []).reduce((s, it) => s + it.quantity, 0)} items
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm sm:text-base font-extrabold text-slate-900">
                        {formatINR(order.total)}
                      </span>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="border-t border-slate-200 bg-white p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          Customer Mobile
                        </span>
                        {order.customer_phone ? (
                          <a
                            href={`tel:${order.customer_phone}`}
                            className="font-bold text-sky-700 hover:underline"
                          >
                            {order.customer_phone}
                          </a>
                        ) : (
                          <span className="text-slate-400">Not provided</span>
                        )}
                      </div>

                      <div className="space-y-1 text-xs">
                        {(order.items ?? []).map((it) => (
                          <div key={it.id} className="flex justify-between gap-2 text-slate-700">
                            <span className="truncate">
                              {it.product_name} × {it.quantity}
                            </span>
                            <span className="font-semibold shrink-0">
                              {formatINR(it.line_total)}
                            </span>
                          </div>
                        ))}
                        {order.discount > 0 && (
                          <div className="flex justify-between text-emerald-700 pt-1 border-t border-slate-100">
                            <span>Discount</span>
                            <span>-{formatINR(order.discount)}</span>
                          </div>
                        )}
                        {(order.gst_amount ?? 0) > 0 && (
                          <div className="flex justify-between text-slate-600">
                            <span>GST ({order.gst_rate ?? 0}%)</span>
                            <span>{formatINR(order.gst_amount ?? 0)}</span>
                          </div>
                        )}
                      </div>

                      {deleteError && confirmDeleteId === order.id && (
                        <p className="rounded-xl bg-rose-50 border border-rose-200 p-2 text-xs text-rose-700">
                          {deleteError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (printerConnected && onPrintBluetooth) {
                              void onPrintBluetooth(order);
                            } else {
                              printBrowserReceipt(order, shopSettings);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>{printerConnected ? "Reprint (BT Printer)" : "Reprint Receipt"}</span>
                        </button>

                        {onDeleteOrder && (
                          confirmDeleteId === order.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === order.id}
                                onClick={async () => {
                                  setDeletingId(order.id);
                                  setDeleteError(null);
                                  const res = await onDeleteOrder(order.id);
                                  setDeletingId(null);
                                  if (res?.error) {
                                    setDeleteError(res.error);
                                    return;
                                  }
                                  setConfirmDeleteId(null);
                                  setExpandedOrderId(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                              >
                                {deletingId === order.id && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                <span>Confirm Delete</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  setDeleteError(null);
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(order.id);
                                setDeleteError(null);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete Sale</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
