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
} from "lucide-react";
import type { Order, PaymentMethod, ShopSettings } from "@/types/pos";
import { formatINR } from "@/lib/pos-data";
import { printBrowserReceipt } from "@/lib/receipt";

type DateFilter = "today" | "week" | "month" | "all";

interface SalesPanelProps {
  orders: Order[];
  loading: boolean;
  dataSource: "supabase" | "local";
  onRefresh: () => Promise<void>;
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
  onRefresh,
  onPrintBluetooth,
  printerConnected = false,
  shopSettings,
}: SalesPanelProps) {
  const [dateFilter, setDateFilter] = useState<DateFilter>("today");
  const [search, setSearch] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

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
        (order.items ?? []).some((it) => it.product_name.toLowerCase().includes(q));

      return matchesDate && matchesSearch;
    });
  }, [orders, dateFilter, search]);

  const stats = useMemo(() => {
    const totalSales = filteredOrders.reduce((s, o) => s + o.total, 0);
    const totalBills = filteredOrders.length;
    const avgBill = totalBills > 0 ? totalSales / totalBills : 0;
    const itemsSold = filteredOrders.reduce(
      (s, o) => s + (o.items ?? []).reduce((isum, it) => isum + it.quantity, 0),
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
      byPayment[pm].amount += order.total;
      byPayment[pm].count += 1;

      (order.items ?? []).forEach((it) => {
        const existing = productMap.get(it.product_name) ?? {
          name: it.product_name,
          qty: 0,
          revenue: 0,
        };
        existing.qty += it.quantity;
        existing.revenue += it.line_total;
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

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Total Sales &amp; Reports</h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Track revenue, payment modes &amp; past bills ({dataSource === "supabase" ? "Supabase Live" : "Local Mode"})
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Date Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {FILTER_OPTIONS.map((opt) => {
          const active = dateFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDateFilter(opt.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
                active
                  ? "bg-slate-900 text-white"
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
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Sales</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(stats.totalSales)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Bills</span>
            <Receipt className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.totalBills}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Average Bill</span>
            <TrendingUp className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(stats.avgBill)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Items Sold</span>
            <CupSoda className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{stats.itemsSold}</p>
        </div>
      </div>

      {/* Payment Breakdown & Top Selling Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Payment Breakdown</h2>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { key: "Cash", icon: Banknote, color: "text-emerald-700 bg-emerald-50 border-emerald-200" },
                { key: "UPI", icon: Smartphone, color: "text-sky-700 bg-sky-50 border-sky-200" },
                { key: "Card", icon: CreditCard, color: "text-violet-700 bg-violet-50 border-violet-200" },
              ] as const
            ).map(({ key, icon: Icon, color }) => (
              <div key={key} className={`rounded-xl border p-3 ${color}`}>
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon className="h-3.5 w-3.5" />
                  <span>{key}</span>
                </div>
                <p className="mt-1.5 text-base sm:text-lg font-extrabold">
                  {formatINR(stats.byPayment[key].amount)}
                </p>
                <p className="text-[11px] opacity-80">{stats.byPayment[key].count} bills</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Top Selling Items</h2>
          {stats.topItems.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No sales in this period yet.</p>
          ) : (
            <div className="space-y-2">
              {stats.topItems.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between text-sm rounded-xl bg-slate-50 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-5 w-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-medium text-slate-800 truncate">{item.name}</span>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <span className="text-xs font-semibold text-slate-500 mr-2">
                      {item.qty} sold
                    </span>
                    <span className="font-bold text-slate-900">{formatINR(item.revenue)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Order History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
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
              placeholder="Search bill # or item..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs outline-none focus:border-slate-900 focus:bg-white"
            />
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
                  className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedOrderId(expanded ? null : order.id)}
                    className="w-full flex items-center justify-between gap-3 p-3 text-left hover:bg-slate-100/70 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs sm:text-sm font-bold text-slate-900">
                          {order.order_number}
                        </span>
                        <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {order.payment_method}
                        </span>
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
                    <div className="border-t border-slate-200 bg-white p-3 space-y-2.5">
                      <div className="space-y-1 text-xs">
                        {(order.items ?? []).map((it) => (
                          <div key={it.id} className="flex justify-between text-slate-700">
                            <span>
                              {it.product_name} × {it.quantity}
                            </span>
                            <span className="font-semibold">{formatINR(it.line_total)}</span>
                          </div>
                        ))}
                        {order.discount > 0 && (
                          <div className="flex justify-between text-emerald-700 pt-1 border-t border-slate-100">
                            <span>Discount</span>
                            <span>-{formatINR(order.discount)}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => printBrowserReceipt(order, shopSettings)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Reprint Receipt</span>
                        </button>
                        {onPrintBluetooth && (
                          <button
                            type="button"
                            disabled={!printerConnected}
                            onClick={() => onPrintBluetooth(order)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-45 cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>{printerConnected ? "BT Print 58mm" : "BT Printer Off"}</span>
                          </button>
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
