"use client";

import React from "react";
import Image from "next/image";
import {
  ShoppingBag,
  CupSoda,
  BarChart3,
  Settings,
  Bluetooth,
  LogOut,
} from "lucide-react";
import type { PosTab } from "@/types/pos";

interface PosShellProps {
  activeTab: PosTab;
  onTabChange: (tab: PosTab) => void;
  printerConnected?: boolean;
  printerName?: string | null;
  onLogout?: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: PosTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "billing", label: "Billing", subtitle: "Counter POS", icon: ShoppingBag },
  { id: "products", label: "Products", subtitle: "Menu & Stock", icon: CupSoda },
  { id: "sales", label: "Sales", subtitle: "Bills & Totals", icon: BarChart3 },
  { id: "settings", label: "Settings", subtitle: "Printer & Shop", icon: Settings },
];

export default function PosShell({
  activeTab,
  onTabChange,
  printerConnected = false,
  printerName = null,
  onLogout,
  children,
}: PosShellProps) {
  return (
    <div className="min-h-dvh flex flex-col bg-[#f4f6f9] text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-lg border-b border-slate-200/80 px-3 sm:px-5 md:px-6 flex items-center justify-between gap-2 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative h-9 sm:h-10 w-32 sm:w-44 shrink-0">
            <Image
              src="/logo.png"
              alt="ADSS Signature Food Studio"
              fill
              className="object-contain object-left"
              priority
            />
          </div>
          <span className="hidden md:inline-flex items-center gap-2 rounded-full bg-emerald-50/90 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200/80">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            Fresh Juices &amp; Food POS
          </span>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onTabChange("settings")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-all duration-150 active:scale-95 cursor-pointer ${
              printerConnected
                ? "bg-sky-50 text-sky-700 border-sky-200 shadow-2xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
            title={
              printerConnected
                ? `Connected: ${printerName ?? "Printer"}`
                : "Connect Bluetooth Printer"
            }
          >
            <Bluetooth className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline max-w-[120px] truncate">
              {printerConnected ? printerName || "Printer Ready" : "Printer Off"}
            </span>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-all duration-150 active:scale-95 cursor-pointer"
              title="Lock / Logout POS"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          )}
        </div>
      </header>

      {/* Body: Tablet/Desktop Sidebar + Main Content */}
      <div className="flex-1 flex min-h-0">
        {/* Tablet / Desktop Left Rail */}
        <aside className="hidden md:flex md:w-20 lg:w-60 flex-col bg-white/95 border-r border-slate-200/80 p-2.5 lg:p-3.5 gap-1.5 shrink-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`group flex flex-col lg:flex-row items-center lg:justify-start justify-center gap-1 lg:gap-3 rounded-2xl px-2.5 lg:px-3.5 py-2.5 lg:py-3 text-left transition-all duration-200 active:scale-[0.98] cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white shadow-md shadow-slate-900/10"
                    : "text-slate-600 hover:bg-slate-100/90 hover:text-slate-900"
                }`}
              >
                <div
                  className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-200 ${
                    isActive
                      ? "bg-white/15 text-white"
                      : "bg-slate-100 text-slate-600 group-hover:bg-white group-hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="hidden lg:block min-w-0">
                  <p className="text-sm font-bold leading-tight">{item.label}</p>
                  <p
                    className={`text-[11px] leading-tight mt-0.5 ${
                      isActive ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {item.subtitle}
                  </p>
                </div>
                <span className="lg:hidden text-[10px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-3 sm:p-4 md:p-5 lg:p-6 pb-24 md:pb-6 overflow-y-auto scroll-smooth-touch">
          <div key={activeTab} className="animate-tab-in">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-slate-200/90 grid grid-cols-4 h-16 px-1.5 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-all duration-150 active:scale-95 cursor-pointer ${
                isActive ? "text-slate-900" : "text-slate-400 hover:text-slate-700"
              }`}
            >
              <div
                className={`rounded-full px-3.5 py-1 transition-all duration-200 ${
                  isActive ? "bg-slate-900 text-white shadow-xs" : ""
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
