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
} from "lucide-react";
import type { ShopSettings } from "@/types/pos";
import { saveShopSettings } from "@/lib/pos-data";
import { isWebBluetoothSupported } from "@/lib/bluetooth-printer";

interface SettingsPanelProps {
  settings: ShopSettings;
  onSettingsSaved: (updated: ShopSettings) => void;
  printerConnected: boolean;
  printerName: string | null;
  printerBusy: boolean;
  printerStatusMsg: string | null;
  autoPrint: boolean;
  onToggleAutoPrint: (val: boolean) => void;
  onConnectPrinter: () => Promise<void>;
  onDisconnectPrinter: () => void;
  onTestPrint: () => Promise<void>;
}

export default function SettingsPanel({
  settings,
  onSettingsSaved,
  printerConnected,
  printerName,
  printerBusy,
  printerStatusMsg,
  autoPrint,
  onToggleAutoPrint,
  onConnectPrinter,
  onDisconnectPrinter,
  onTestPrint,
}: SettingsPanelProps) {
  const [form, setForm] = useState<ShopSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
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

    const res = await saveShopSettings(form);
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
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Bluetooth thermal printer connection &amp; ADSS Signature Food Studio receipt details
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
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tagline
            </label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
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
    </div>
  );
}
