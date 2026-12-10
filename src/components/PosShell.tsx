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

const NAV_ITEMS: { id: PosTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "billing", label: "Billing", icon: ShoppingBag },
  { id: "products", label: "Products", icon: CupSoda },
  { id: "sales", label: "Sales", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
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
    <div className="min-h-dvh flex flex-col bg-slate-100/70 text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 md:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative h-10 w-36 sm:w-44 shrink-0">
            <Image
              src="/logo.png"
              alt="ADSS Signature Food Studio"
              fill
              className="object-contain object-left"
              priority
            />
          </div>
          <span className="hidden md:inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 border border-slate-200/80">
            Fresh Juices &amp; Food POS
          </span>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onTabChange("settings")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition cursor-pointer ${
              printerConnected
                ? "bg-sky-50 text-sky-700 border-sky-200 shadow-2xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
            title={printerConnected ? `Connected: ${printerName ?? "Printer"}` : "Connect Bluetooth Printer"}
          >
            <Bluetooth className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {printerConnected ? printerName || "Printer Ready" : "Printer Off"}
            </span>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
              title="Lock / Logout POS"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          )}
        </div>
      </header>

      {/* Body: Tablet/Desktop Sidebar + Main Content */}
      <div className="flex-1 flex min-h-0">
        {/* Tablet / Desktop Left Rail */}
        <aside className="hidden md:flex md:w-24 lg:w-56 flex-col bg-white border-r border-slate-200/90 p-3 gap-1.5 shrink-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex flex-col lg:flex-row items-center lg:justify-start justify-center gap-1.5 lg:gap-3 rounded-xl px-3.5 py-3 text-xs lg:text-sm font-semibold transition cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-3 sm:p-4 md:p-6 pb-24 md:pb-6 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-slate-200 grid grid-cols-4 h-16 px-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                isActive ? "text-slate-900" : "text-slate-400 hover:text-slate-700"
              }`}
            >
              <div
                className={`rounded-full px-3 py-1 transition ${
                  isActive ? "bg-slate-900 text-white" : ""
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
