"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Lock, Eye, EyeOff, ArrowRight, AlertCircle } from "lucide-react";

interface LoginScreenProps {
  expectedPassword: string;
  onLoginSuccess: () => void;
}

export default function LoginScreen({ expectedPassword, onLoginSuccess }: LoginScreenProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password === expectedPassword) {
      setError(null);
      onLoginSuccess();
    } else {
      setError("Incorrect password. Please try again.");
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[radial-gradient(circle_at_top,#e2e8f0_0%,#f4f6f9_55%,#eef2f6_100%)] px-4 py-8">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-xl shadow-slate-900/5 space-y-6">
        <div className="text-center space-y-3">
          <div className="relative h-14 w-48 mx-auto">
            <Image
              src="/logo.png"
              alt="ADSS Signature Food Studio"
              fill
              className="object-contain"
              priority
            />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200/80 px-3 py-1 text-xs font-semibold text-slate-600">
            <Lock className="h-3.5 w-3.5" />
            <span>POS Terminal Login</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Enter Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter POS password"
                autoFocus
                required
                className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-4 pr-11 py-3 text-sm outline-none focus:border-slate-900 focus:bg-white focus:ring-2 focus:ring-slate-900/10 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.99] transition shadow-sm cursor-pointer"
          >
            <span>Unlock POS</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
