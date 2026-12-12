"use client";

import React, { useCallback, useEffect, useState } from "react";
import PosShell from "@/components/PosShell";
import ProductsPanel from "@/components/ProductsPanel";
import BillingPanel from "@/components/BillingPanel";
import SalesPanel from "@/components/SalesPanel";
import SettingsPanel from "@/components/SettingsPanel";
import LoginScreen from "@/components/LoginScreen";
import { clearAuthCookie, isAuthCookieValid, setAuthCookie } from "@/lib/auth";
import { Loader2 } from "lucide-react";
import { ensureSupabaseClient, getSupabaseClient } from "@/lib/supabase";
import {
  DEFAULT_SETTINGS,
  deleteOrder,
  fetchCategories,
  fetchOrders,
  fetchProducts,
  fetchShopSettings,
} from "@/lib/pos-data";
import {
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  printEscPosOrder,
  printTestSlip,
} from "@/lib/bluetooth-printer";
import { printBrowserReceipt } from "@/lib/receipt";
import type { Category, Order, PosTab, Product, ShopSettings } from "@/types/pos";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<PosTab>("billing");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [shopSettings, setShopSettings] = useState<ShopSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [dataSource, setDataSource] = useState<"supabase" | "local">("local");
  const [ordersSource, setOrdersSource] = useState<"supabase" | "local">("local");
  const [dbError, setDbError] = useState<string | null>(null);
  const [ordersDbError, setOrdersDbError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  // Bluetooth Printer State
  const [printerConnected, setPrinterConnected] = useState(false);
  const [printerName, setPrinterName] = useState<string | null>(null);
  const [printerBusy, setPrinterBusy] = useState(false);
  const [printerStatusMsg, setPrinterStatusMsg] = useState<string | null>(null);
  const [autoPrint, setAutoPrint] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = window.localStorage.getItem("adss_pos_autoprint");
    return saved === null ? true : saved === "true";
  });

  function handleToggleAutoPrint(val: boolean) {
    setAutoPrint(val);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("adss_pos_autoprint", String(val));
    }
  }

  const loadMenuData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const [prodRes, catRes] = await Promise.all([fetchProducts(), fetchCategories()]);
    setProducts(prodRes.data);
    setCategories(catRes.data);
    setDataSource(prodRes.source);
    setDbError(prodRes.error || catRes.error || null);
    if (!silent) setLoading(false);
  }, []);

  const loadOrdersData = useCallback(async (silent = false) => {
    if (!silent) setOrdersLoading(true);
    const res = await fetchOrders();
    setOrders(res.data);
    setOrdersSource(res.source);
    setOrdersDbError(res.error || null);
    if (!silent) setOrdersLoading(false);
  }, []);

  const loadSettingsData = useCallback(async () => {
    const res = await fetchShopSettings();
    setShopSettings(res.data);
  }, []);

  function handleTabChange(tab: PosTab) {
    setActiveTab(tab);
    if (tab === "billing" || tab === "products") {
      void loadMenuData(true);
    } else if (tab === "sales") {
      void loadOrdersData(true);
    } else if (tab === "settings") {
      void loadSettingsData();
    }
  }

  useEffect(() => {
    let active = true;
    let activeChannel: ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["channel"]> | null = null;
    let activeClient: ReturnType<typeof getSupabaseClient> = null;

    const fallbackTimer = window.setTimeout(() => {
      if (!active) return;
      setAuthenticated((prev) => prev || isAuthCookieValid(DEFAULT_SETTINGS.pos_password || "password"));
      setAuthChecked(true);
    }, 3000);

    async function init() {
      try {
        const supabase = await ensureSupabaseClient();
        if (!active) return;

        if (supabase) {
          activeClient = supabase;
          activeChannel = supabase
            .channel("pos-realtime-sync")
            .on("postgres_changes", { event: "*", schema: "public", table: "products" }, () => {
              void loadMenuData(true);
            })
            .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, () => {
              void loadMenuData(true);
            })
            .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
              void loadOrdersData(true);
            })
            .on("postgres_changes", { event: "*", schema: "public", table: "shop_settings" }, () => {
              void loadSettingsData();
            })
            .subscribe();
        }

        const settingsRes = await fetchShopSettings();
        if (!active) return;
        setShopSettings(settingsRes.data);
        setAuthenticated(isAuthCookieValid(settingsRes.data.pos_password || "password"));
        setAuthChecked(true);
        window.clearTimeout(fallbackTimer);

        const [prodRes, catRes, ordRes] = await Promise.all([
          fetchProducts(),
          fetchCategories(),
          fetchOrders(),
        ]);
        if (!active) return;
        setProducts(prodRes.data);
        setCategories(catRes.data);
        setDataSource(prodRes.source);
        setDbError(prodRes.error || catRes.error || null);
        setOrders(ordRes.data);
        setOrdersSource(ordRes.source);
        setOrdersDbError(ordRes.error || null);
      } catch {
        if (!active) return;
        setAuthenticated(isAuthCookieValid(DEFAULT_SETTINGS.pos_password || "password"));
      } finally {
        if (active) {
          setLoading(false);
          setOrdersLoading(false);
          setAuthChecked(true);
          window.clearTimeout(fallbackTimer);
        }
      }
    }
    void init();
    // Keep Supabase active in background on startup & every 12h if POS stays open
    void fetch("/api/keep-alive", { cache: "no-store" }).catch(() => {});
    const keepAliveTimer = window.setInterval(() => {
      void fetch("/api/keep-alive", { cache: "no-store" }).catch(() => {});
    }, 12 * 60 * 60 * 1000);

    // Cross-device sync: refresh on focus/visibility + 10s polling
    const syncAll = () => {
      if (document.visibilityState === "hidden") return;
      void loadMenuData(true);
      void loadOrdersData(true);
      void loadSettingsData();
    };
    window.addEventListener("focus", syncAll);
    document.addEventListener("visibilitychange", syncAll);
    const syncTimer = window.setInterval(syncAll, 10000);

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      window.clearInterval(keepAliveTimer);
      window.clearInterval(syncTimer);
      window.removeEventListener("focus", syncAll);
      document.removeEventListener("visibilitychange", syncAll);
      if (activeChannel && activeClient) {
        void activeClient.removeChannel(activeChannel);
      }
    };
  }, [loadMenuData, loadOrdersData, loadSettingsData]);

  async function handleConnectPrinter() {
    setPrinterBusy(true);
    setPrinterStatusMsg(null);
    const res = await connectBluetoothPrinter(() => {
      setPrinterConnected(false);
      setPrinterName(null);
      setPrinterStatusMsg("Bluetooth printer disconnected.");
    });
    setPrinterBusy(false);

    if (res.error) {
      setPrinterStatusMsg(res.error);
      return;
    }

    setPrinterConnected(true);
    setPrinterName(res.deviceName);
    setPrinterStatusMsg(`Connected to ${res.deviceName}.`);
  }

  function handleDisconnectPrinter() {
    disconnectBluetoothPrinter();
    setPrinterConnected(false);
    setPrinterName(null);
    setPrinterStatusMsg("Printer disconnected.");
  }

  async function handleTestPrint() {
    setPrinterBusy(true);
    const res = await printTestSlip(shopSettings);
    setPrinterBusy(false);
    setPrinterStatusMsg(res.error ? res.error : "Test receipt sent to printer.");
  }

  async function handlePrintBluetooth(order: Order) {
    const res = await printEscPosOrder(order, shopSettings);
    if (res.error) {
      setPrinterStatusMsg(res.error);
    }
  }

  function handleLoginSuccess() {
    setAuthCookie(shopSettings.pos_password || "password");
    setAuthenticated(true);
  }

  function handleLogout() {
    clearAuthCookie();
    setAuthenticated(false);
  }

  if (!authChecked) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-100 text-slate-500 gap-2 text-sm">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>Loading POS...</span>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <LoginScreen
        expectedPassword={shopSettings.pos_password || "password"}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <PosShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      printerConnected={printerConnected}
      printerName={printerName}
      onLogout={handleLogout}
    >
      {activeTab === "billing" ? (
        <BillingPanel
          products={products}
          categories={categories}
          loading={loading}
          onGoToProducts={() => handleTabChange("products")}
          printerConnected={printerConnected}
          onPrintBluetooth={handlePrintBluetooth}
          shopSettings={shopSettings}
          onOrderCompleted={(newOrder) => {
            setOrders((prev) => [newOrder, ...prev]);
            if (autoPrint) {
              if (printerConnected) {
                void handlePrintBluetooth(newOrder);
              } else {
                printBrowserReceipt(newOrder, shopSettings);
              }
            }
          }}
        />
      ) : activeTab === "products" ? (
        <ProductsPanel
          products={products}
          categories={categories}
          loading={loading}
          dataSource={dataSource}
          dbError={dbError}
          onRefresh={loadMenuData}
        />
      ) : activeTab === "sales" ? (
        <SalesPanel
          orders={orders}
          loading={ordersLoading}
          dataSource={ordersSource}
          dbError={ordersDbError}
          onRefresh={loadOrdersData}
          onDeleteOrder={async (id) => {
            const res = await deleteOrder(id);
            if (!res.error) {
              setOrders((prev) => prev.filter((o) => o.id !== id));
            }
            return res;
          }}
          printerConnected={printerConnected}
          onPrintBluetooth={handlePrintBluetooth}
          shopSettings={shopSettings}
        />
      ) : (
        <SettingsPanel
          settings={shopSettings}
          onSettingsSaved={setShopSettings}
          dataSource={dataSource}
          printerConnected={printerConnected}
          printerName={printerName}
          printerBusy={printerBusy}
          printerStatusMsg={printerStatusMsg}
          autoPrint={autoPrint}
          onToggleAutoPrint={handleToggleAutoPrint}
          onConnectPrinter={handleConnectPrinter}
          onDisconnectPrinter={handleDisconnectPrinter}
          onTestPrint={handleTestPrint}
          onLogout={handleLogout}
        />
      )}
    </PosShell>
  );
}
