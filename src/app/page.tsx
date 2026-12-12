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
import {
  DEFAULT_SETTINGS,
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

  const loadMenuData = useCallback(async () => {
    setLoading(true);
    const [prodRes, catRes] = await Promise.all([fetchProducts(), fetchCategories()]);
    setProducts(prodRes.data);
    setCategories(catRes.data);
    setDataSource(prodRes.source);
    setDbError(prodRes.error || catRes.error || null);
    setLoading(false);
  }, []);

  const loadOrdersData = useCallback(async () => {
    setOrdersLoading(true);
    const res = await fetchOrders();
    setOrders(res.data);
    setOrdersSource(res.source);
    setOrdersDbError(res.error || null);
    setOrdersLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      const [prodRes, catRes, ordRes, settingsRes] = await Promise.all([
        fetchProducts(),
        fetchCategories(),
        fetchOrders(),
        fetchShopSettings(),
      ]);
      if (!active) return;
      setProducts(prodRes.data);
      setCategories(catRes.data);
      setDataSource(prodRes.source);
      setDbError(prodRes.error || catRes.error || null);
      setLoading(false);
      setOrders(ordRes.data);
      setOrdersSource(ordRes.source);
      setOrdersDbError(ordRes.error || null);
      setOrdersLoading(false);
      setShopSettings(settingsRes.data);
      setAuthenticated(isAuthCookieValid(settingsRes.data.pos_password || "password"));
      setAuthChecked(true);
    }
    void init();
    // Keep Supabase active in background on startup & every 12h if POS stays open
    void fetch("/api/keep-alive", { cache: "no-store" }).catch(() => {});
    const keepAliveTimer = window.setInterval(() => {
      void fetch("/api/keep-alive", { cache: "no-store" }).catch(() => {});
    }, 12 * 60 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(keepAliveTimer);
    };
  }, []);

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
      onTabChange={setActiveTab}
      printerConnected={printerConnected}
      printerName={printerName}
      onLogout={handleLogout}
    >
      {activeTab === "billing" ? (
        <BillingPanel
          products={products}
          categories={categories}
          loading={loading}
          onGoToProducts={() => setActiveTab("products")}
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
          printerConnected={printerConnected}
          onPrintBluetooth={handlePrintBluetooth}
          shopSettings={shopSettings}
        />
      ) : (
        <SettingsPanel
          settings={shopSettings}
          onSettingsSaved={setShopSettings}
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
