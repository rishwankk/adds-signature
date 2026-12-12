"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  Bluetooth,
  BluetoothConnected,
  BluetoothOff,
  Printer,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Store,
  Lock,
  LogOut,
  Activity,
} from "lucide-react";
import type { ShopSettings } from "@/types/pos";
import { saveShopSettings } from "@/lib/pos-data";
import { isWebBluetoothSupported } from "@/lib/bluetooth-printer";
import { setAuthCookie } from "@/lib/auth";

interface SettingsPanelProps {
  settings: ShopSettings;
  onSettingsSaved: (updated: ShopSettings) => void;
  dataSource?: "supabase" | "local";
  printerConnected: boolean;
  printerName: string | null;
  printerBusy: boolean;
  printerStatusMsg: string | null;
  autoPrint: boolean;
  onToggleAutoPrint: (val: boolean) => void;
  onConnectPrinter: () => Promise<void>;
  onDisconnectPrinter: () => void;
  onTestPrint: () => Promise<void>;
  onLogout: () => void;
}

export default function SettingsPanel({
  settings,
  onSettingsSaved,
  dataSource = "local",
  printerConnected,
  printerName,
  printerBusy,
  printerStatusMsg,
  autoPrint,
  onToggleAutoPrint,
  onConnectPrinter,
  onDisconnectPrinter,
  onTestPrint,
  onLogout,
}: SettingsPanelProps) {
  const [form, setForm] = useState<ShopSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  // Password Change State
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [keepAliveBusy, setKeepAliveBusy] = useState(false);
  const [keepAliveMsg, setKeepAliveMsg] = useState<string | null>(null);
  const btSupported = useSyncExternalStore(
    () => () => {},
    () => isWebBluetoothSupported(),
    () => true
  );

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    setSaveErr(null);

    const res = await saveShopSettings({
      ...form,
      pos_password: settings.pos_password,
    });
    setSaving(false);

    if (res.error) {
      setSaveErr(res.error);
      return;
    }

    if (res.data) {
      onSettingsSaved(res.data);
    }
    setSaveMsg("Shop settings saved successfully.");
    setTimeout(() => setSaveMsg(null), 3000);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">Settings</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Bluetooth thermal printer, receipt preferences &amp; POS security
        </p>
      </div>

      {/* Bluetooth Printer Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${
                printerConnected
                  ? "bg-sky-100 text-sky-700"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {printerConnected ? (
                <BluetoothConnected className="h-6 w-6" />
              ) : (
                <Bluetooth className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bluetooth Thermal Printer
              </h2>
              <p className="text-xs text-slate-500">
                {printerConnected
                  ? `Connected to ${printerName || "Thermal Printer"}`
                  : "Connect your 58mm / 80mm BLE ESC/POS printer"}
              </p>
            </div>
          </div>

          <span
            className={`self-start sm:self-center inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
              printerConnected
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                printerConnected ? "bg-emerald-500" : "bg-slate-400"
              }`}
            />
            {printerConnected ? "Connected" : "Disconnected"}
          </span>
        </div>

        {!btSupported && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
            <span>
              Web Bluetooth requires <strong>Chrome or Edge</strong> over{" "}
              <strong>HTTPS</strong> (or <code className="font-mono">localhost</code>). Browser
              printing still works on all devices.
            </span>
          </div>
        )}

        {printerStatusMsg && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
            {printerStatusMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {!printerConnected ? (
            <button
              type="button"
              disabled={printerBusy || !btSupported}
              onClick={onConnectPrinter}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
            >
              {printerBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Bluetooth className="h-4 w-4" />
              )}
              <span>{printerBusy ? "Connecting..." : "Connect Bluetooth Printer"}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={printerBusy}
                onClick={onTestPrint}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-45 cursor-pointer"
              >
                {printerBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                <span>Test Print ({form.printer_width})</span>
              </button>

              <button
                type="button"
                onClick={onDisconnectPrinter}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <BluetoothOff className="h-4 w-4" />
                <span>Disconnect</span>
              </button>
            </>
          )}
        </div>

        <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Auto-print receipt on Complete Bill
            </p>
            <p className="text-xs text-slate-500">
              Automatically prints to Bluetooth printer (if connected) or opens the print dialog
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoPrint}
            onChange={(e) => onToggleAutoPrint(e.target.checked)}
            className="h-4 w-4 accent-slate-900 shrink-0 ml-3"
          />
        </label>
      </div>

      {/* Shop & Receipt Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Store className="h-5 w-5 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900">Shop &amp; Receipt Details</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Shop Name
            </label>
            <input
              type="text"
              value={form.shop_name}
              onChange={(e) => setForm((p) => ({ ...p, shop_name: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Tagline (Optional)
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.show_tagline)}
                  onChange={(e) => setForm((p) => ({ ...p, show_tagline: e.target.checked }))}
                  className="h-3.5 w-3.5 accent-slate-900"
                />
                <span>Show on receipt</span>
              </label>
            </div>
            <input
              type="text"
              value={form.tagline}
              disabled={!form.show_tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              placeholder="e.g., Fresh Juices & Food Studio"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Phone Number
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+91 ..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Thermal Paper Width
            </label>
            <select
              value={form.printer_width}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  printer_width: e.target.value === "80mm" ? "80mm" : "58mm",
                }))
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
            >
              <option value="58mm">58mm (Standard Compact POS)</option>
              <option value="80mm">80mm (Wide POS)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Shop Address
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            placeholder="Street, Area, City"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Receipt Footer Message
          </label>
          <input
            type="text"
            value={form.receipt_footer}
            onChange={(e) => setForm((p) => ({ ...p, receipt_footer: e.target.value }))}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>

        {/* Optional GST Settings */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-800">Enable GST on Bills (Optional)</p>
              <p className="text-xs text-slate-500">
                When enabled, GST % is calculated and shown on bills &amp; receipts
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(form.gst_enabled)}
              onChange={(e) => setForm((p) => ({ ...p, gst_enabled: e.target.checked }))}
              className="h-4 w-4 accent-slate-900 shrink-0 ml-3"
            />
          </label>

          {form.gst_enabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GST Rate (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={form.gst_rate ?? 5}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, gst_rate: Number(e.target.value) || 0 }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GSTIN (Optional)
                </label>
                <input
                  type="text"
                  value={form.gst_number ?? ""}
                  onChange={(e) => setForm((p) => ({ ...p, gst_number: e.target.value }))}
                  placeholder="e.g., 29ABCDE1234F1Z5"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
            </div>
          )}
        </div>

        {saveErr && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-medium text-rose-700">
            {saveErr}
          </p>
        )}

        {saveMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>{saveMsg}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Settings</span>
          </button>
        </div>
      </form>

      {/* POS Login Password */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setPwMsg(null);
          setPwErr(null);

          const expected = settings.pos_password || "password";
          if (currentPw !== expected) {
            setPwErr("Current password is incorrect.");
            return;
          }
          if (newPw.length < 4) {
            setPwErr("New password must be at least 4 characters.");
            return;
          }
          if (newPw !== confirmPw) {
            setPwErr("New password and confirm password do not match.");
            return;
          }

          setPwSaving(true);
          const updated: ShopSettings = { ...settings, pos_password: newPw };
          const res = await saveShopSettings(updated);
          setPwSaving(false);

          if (res.error) {
            setPwErr(res.error);
            return;
          }

          setAuthCookie(newPw);
          onSettingsSaved(res.data || updated);
          setCurrentPw("");
          setNewPw("");
          setConfirmPw("");
          setPwMsg("Password updated and saved to cookies.");
          setTimeout(() => setPwMsg(null), 3500);
        }}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-slate-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">POS Login Password</h2>
              <p className="text-xs text-slate-500">
                Change the password required to access the POS terminal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Lock POS</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              placeholder="Current password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="Min 4 characters"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>
        </div>

        {pwErr && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-medium text-rose-700">
            {pwErr}
          </p>
        )}

        {pwMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>{pwMsg}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pwSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            {pwSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            <span>Update Password</span>
          </button>
        </div>
      </form>

      {/* Supabase 7-Day Pause Protection */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Database Sync &amp; Keep-Alive</h2>
              <p className="text-xs text-slate-500">
                {dataSource === "supabase"
                  ? "Connected to Supabase — cross-device sync is active"
                  : "Local Only Mode — check NEXT_PUBLIC_SUPABASE_URL & ANON_KEY on your host"}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={keepAliveBusy}
            onClick={async () => {
              setKeepAliveBusy(true);
              setKeepAliveMsg(null);
              try {
                const res = await fetch("/api/keep-alive", { cache: "no-store" });
                const json = (await res.json()) as { ok?: boolean; supabase?: string; error?: string };
                if (json.ok && json.supabase === "active") {
                  setKeepAliveMsg("Supabase database is active and awake.");
                } else if (json.supabase === "not_configured") {
                  setKeepAliveMsg("Running in local mode (Supabase keys not configured).");
                } else {
                  setKeepAliveMsg(json.error || "Database ping returned an error.");
                }
              } catch {
                setKeepAliveMsg("Unable to reach keep-alive endpoint.");
              } finally {
                setKeepAliveBusy(false);
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            {keepAliveBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Activity className="h-3.5 w-3.5 text-emerald-600" />
            )}
            <span>Ping Database Now</span>
          </button>
        </div>

        {keepAliveMsg && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700">
            {keepAliveMsg}
          </div>
        )}
      </div>
    </div>
  );
}
