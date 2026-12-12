"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  CreditCard,
  Banknote,
  Smartphone,
  CheckCircle2,
  Printer,
  X,
  CupSoda,
  Loader2,
  ArrowRight,
  Phone,
} from "lucide-react";
import type { CartItem, Category, Order, PaymentMethod, Product, ShopSettings } from "@/types/pos";
import {
  createOrder,
  formatINR,
  getCategoryBadgeClass,
  getCategoryDotClass,
} from "@/lib/pos-data";
import { printBrowserReceipt } from "@/lib/receipt";

interface BillingPanelProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  onGoToProducts: () => void;
  onOrderCompleted?: (order: Order) => void;
  onPrintBluetooth?: (order: Order) => Promise<void>;
  printerConnected?: boolean;
  shopSettings?: ShopSettings;
}

const PAYMENT_METHODS: {
  id: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "Cash", label: "Cash", icon: Banknote },
  { id: "UPI", label: "UPI", icon: Smartphone },
  { id: "Card", label: "Card", icon: CreditCard },
];

export default function BillingPanel({
  products,
  categories,
  loading,
  onGoToProducts,
  onOrderCompleted,
  onPrintBluetooth,
  printerConnected = false,
  shopSettings,
}: BillingPanelProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [gstOverride, setGstOverride] = useState<boolean | null>(null);

  const gstEnabled = gstOverride !== null ? gstOverride : Boolean(shopSettings?.gst_enabled);
  const activeGstRate = gstEnabled ? Math.max(0, Number(shopSettings?.gst_rate ?? 5)) : 0;

  const categoryNames = useMemo(() => {
    const names = new Set<string>(categories.map((c) => c.name));
    products.forEach((p) => {
      if (p.category) names.add(p.category);
    });
    return ["All", ...Array.from(names)];
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === "All" || p.category === selectedCategory;
      const matchesSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, search]);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    cart.forEach((item) => map.set(item.product.id, item.quantity));
    return map;
  }, [cart]);

  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const parsedDiscount = Math.min(Math.max(0, Number(discountInput) || 0), subtotal);
  const taxableAmount = Math.max(0, subtotal - parsedDiscount);
  const gstAmount =
    activeGstRate > 0 ? Number(((taxableAmount * activeGstRate) / 100).toFixed(2)) : 0;
  const grandTotal = Math.max(0, Number((taxableAmount + gstAmount).toFixed(2)));

  function addToCart(product: Product) {
    if (!product.is_available) return;
    setErrorMsg(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function removeItem(productId: string) {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }

  function clearCart() {
    setCart([]);
    setDiscountInput("");
    setCustomerPhone("");
    setGstOverride(null);
    setErrorMsg(null);
  }

  async function handleCheckout() {
    if (cart.length === 0) return;
    setSubmitting(true);
    setErrorMsg(null);

    const res = await createOrder({
      items: cart,
      discount: parsedDiscount,
      gstRate: activeGstRate,
      customerPhone,
      paymentMethod,
    });

    setSubmitting(false);

    if (res.error || !res.data) {
      setErrorMsg(res.error || "Unable to complete order.");
      return;
    }

    setCompletedOrder(res.data);
    setCart([]);
    setDiscountInput("");
    setCustomerPhone("");
    setGstOverride(null);
    setMobileCartOpen(false);
    onOrderCompleted?.(res.data);
  }

  function handleBrowserPrint(order: Order) {
    printBrowserReceipt(order, shopSettings);
  }

  const cartPanelContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 text-sm leading-tight">Current Bill</h2>
            <p className="text-[11px] text-slate-500">
              {totalItems === 0 ? "No items added" : `${totalItems} item${totalItems > 1 ? "s" : ""}`}
            </p>
          </div>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="rounded-lg px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2 min-h-[160px] max-h-[40dvh] md:max-h-[calc(100dvh-26rem)]">
        {cart.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 text-slate-400">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-2.5">
              <CupSoda className="h-6 w-6 opacity-60" />
            </div>
            <p className="text-sm font-semibold text-slate-600">Cart is empty</p>
            <p className="text-xs text-slate-400 mt-0.5">Tap any menu item to start billing</p>
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.product.id}
              className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50/90 border border-slate-200/70 p-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                  {item.product.name}
                </p>
                <p className="text-[11px] text-slate-500">{formatINR(item.product.price)} each</p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => updateQty(item.product.id, -1)}
                  className="h-8 w-8 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-6 text-center text-xs sm:text-sm font-bold text-slate-900">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateQty(item.product.id, 1)}
                  className="h-8 w-8 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="text-right w-16 shrink-0">
                <p className="text-xs sm:text-sm font-bold text-slate-900">
                  {formatINR(item.product.price * item.quantity)}
                </p>
                <button
                  type="button"
                  onClick={() => removeItem(item.product.id)}
                  className="text-[11px] text-rose-500 hover:text-rose-700 inline-flex items-center gap-0.5 cursor-pointer"
                  title="Remove item"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Customer Phone, Discount, GST & Payment */}
      <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
        <div className="relative flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-slate-900 focus-within:bg-white transition">
          <Phone className="h-3.5 w-3.5 text-slate-400 mr-2 shrink-0" />
          <input
            type="tel"
            inputMode="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="Customer mobile (optional)"
            className="w-full min-w-0 bg-transparent text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none"
          />
          {customerPhone && (
            <button
              type="button"
              onClick={() => setCustomerPhone("")}
              className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
              aria-label="Clear customer mobile"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <label className="text-[11px] font-semibold text-slate-600 shrink-0">Disc ₹</label>
            <input
              type="number"
              min="0"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              placeholder="0"
              className="w-full min-w-0 bg-transparent text-right text-xs sm:text-sm font-bold text-slate-900 outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 cursor-pointer">
            <span className="text-[11px] font-semibold text-slate-700 truncate">
              GST ({Number(shopSettings?.gst_rate ?? 5)}%)
            </span>
            <input
              type="checkbox"
              checked={gstEnabled}
              onChange={(e) => setGstOverride(e.target.checked)}
              className="h-4 w-4 accent-slate-900 shrink-0"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {PAYMENT_METHODS.map((pm) => {
            const Icon = pm.icon;
            const active = paymentMethod === pm.id;
            return (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{pm.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-1 text-xs sm:text-sm">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal</span>
            <span className="font-medium text-slate-700">{formatINR(subtotal)}</span>
          </div>
          {parsedDiscount > 0 && (
            <div className="flex justify-between text-emerald-700 font-medium">
              <span>Discount</span>
              <span>-{formatINR(parsedDiscount)}</span>
            </div>
          )}
          {gstAmount > 0 && (
            <div className="flex justify-between text-slate-600 font-medium">
              <span>GST ({activeGstRate}%)</span>
              <span>{formatINR(gstAmount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base sm:text-lg font-extrabold text-slate-900 pt-1.5 border-t border-slate-200/80">
            <span>Total</span>
            <span className="text-emerald-700">{formatINR(grandTotal)}</span>
          </div>
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          disabled={cart.length === 0 || submitting}
          onClick={handleCheckout}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99] transition cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving Bill...</span>
            </>
          ) : (
            <span>Complete Bill • {formatINR(grandTotal)}</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        {/* Left: Menu Selection */}
        <div className="md:col-span-7 lg:col-span-8 space-y-3.5">
          {/* Search & Categories */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-3.5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search juices, shakes, snacks..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white transition"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {categoryNames.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-slate-900 text-white shadow-2xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {cat !== "All" && (
                      <span className={`h-2 w-2 rounded-full ${getCategoryDotClass(cat)}`} />
                    )}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Product Touch Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading menu...</span>
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
              <CupSoda className="h-8 w-8 mx-auto text-slate-400" />
              <h2 className="font-semibold text-slate-900">Your menu is empty</h2>
              <p className="text-sm text-slate-500">
                Add your juices and snacks in the Products tab to start billing.
              </p>
              <button
                type="button"
                onClick={onGoToProducts}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <span>Go to Products</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-2">
              <p className="font-semibold text-slate-800 text-sm">No matching items</p>
              <p className="text-xs text-slate-500">Try clearing your search or choosing All.</p>
            </div>
          ) : (
            <div
              className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3 ${
                totalItems > 0 ? "pb-24 md:pb-0" : "pb-4 md:pb-0"
              }`}
            >
              {filteredProducts.map((product) => {
                const qty = cartQtyMap.get(product.id) ?? 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={!product.is_available}
                    onClick={() => addToCart(product)}
                    className={`group relative overflow-hidden text-left rounded-2xl border p-3.5 flex flex-col justify-between min-h-[116px] transition-all duration-150 ${
                      product.is_available
                        ? qty > 0
                          ? "bg-emerald-50/75 border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm hover:-translate-y-0.5 active:scale-[0.97] cursor-pointer"
                          : "bg-white border-slate-200/90 hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-900/5 active:scale-[0.97] cursor-pointer"
                        : "bg-slate-100 border-slate-200 opacity-55 cursor-not-allowed"
                    }`}
                  >
                    <span
                      className={`absolute top-0 inset-x-0 h-1 ${
                        qty > 0 ? "bg-emerald-500" : getCategoryDotClass(product.category)
                      }`}
                    />
                    {qty > 0 && (
                      <span className="animate-pop-in absolute top-2.5 right-2.5 h-6 min-w-6 px-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shadow-sm">
                        {qty}
                      </span>
                    )}
                    <div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold max-w-full truncate ${getCategoryBadgeClass(
                          product.category
                        )}`}
                      >
                        {product.category}
                      </span>
                      <p className="mt-2 text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                        {product.name}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm sm:text-base font-extrabold text-slate-900">
                        {formatINR(product.price)}
                      </span>
                      {!product.is_available ? (
                        <span className="text-[10px] font-semibold text-rose-600">Out</span>
                      ) : (
                        <span className="h-6 w-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center text-xs font-bold">
                          +
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Tablet (768px+) & Desktop Persistent Cart */}
        <div className="hidden md:block md:col-span-5 lg:col-span-4 sticky top-20 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs min-h-[calc(100dvh-7rem)]">
          {cartPanelContent}
        </div>
      </div>

      {/* Mobile Sticky Cart Bar */}
      {totalItems > 0 && (
        <div className="md:hidden fixed bottom-20 inset-x-3 z-20 animate-sheet-in">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3.5 text-white shadow-xl shadow-slate-900/25 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-white">
                {totalItems} {totalItems === 1 ? "item" : "items"}
              </span>
              <span className="text-sm font-semibold">View Bill</span>
            </div>
            <span className="text-base font-extrabold">{formatINR(grandTotal)}</span>
          </button>
        </div>
      )}

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-[2px]">
          <div className="animate-sheet-in w-full rounded-t-3xl bg-white p-5 shadow-2xl max-h-[88dvh] flex flex-col">
            <div className="flex items-center justify-between mb-1">
              <div className="h-1 w-10 rounded-full bg-slate-300 mx-auto" />
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                aria-label="Close cart"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {cartPanelContent}
          </div>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {completedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="animate-pop-in w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <CheckCircle2 className="h-5 w-5" />
                <span>Bill Saved</span>
              </div>
              <button
                type="button"
                onClick={() => setCompletedOrder(null)}
                className="rounded-full p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 58mm Thermal Receipt Preview */}
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 font-mono text-xs text-slate-800 space-y-2">
              <div className="text-center space-y-0.5">
                <div className="relative h-9 w-36 mx-auto mb-1">
                  <Image
                    src="/logo.png"
                    alt={shopSettings?.shop_name || "ADSS Signature Food Studio"}
                    fill
                    className="object-contain"
                  />
                </div>
                {shopSettings?.show_tagline && shopSettings?.tagline && (
                  <p className="text-[11px] text-slate-500">{shopSettings.tagline}</p>
                )}
                {shopSettings?.phone && (
                  <p className="text-[11px] text-slate-600">Ph: {shopSettings.phone}</p>
                )}
                {shopSettings?.address && (
                  <p className="text-[11px] text-slate-500">{shopSettings.address}</p>
                )}
                {(completedOrder.gst_amount ?? 0) > 0 && shopSettings?.gst_number && (
                  <p className="text-[11px] text-slate-600">GSTIN: {shopSettings.gst_number}</p>
                )}
                <p className="text-[11px] text-slate-500">
                  {new Date(completedOrder.created_at).toLocaleString()}
                </p>
                <p className="font-semibold">Bill: {completedOrder.order_number}</p>
                {completedOrder.customer_phone && (
                  <p className="text-[11px] text-slate-600">
                    Customer: {completedOrder.customer_phone}
                  </p>
                )}
              </div>
              <div className="border-t border-dashed border-slate-300 my-2" />
              <div className="space-y-1">
                {(completedOrder.items ?? []).map((it) => (
                  <div key={it.id} className="flex justify-between gap-2">
                    <span className="truncate">
                      {it.product_name} x{it.quantity}
                    </span>
                    <span className="shrink-0">{formatINR(it.line_total)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-dashed border-slate-300 my-2" />
              <div className="space-y-0.5">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatINR(completedOrder.subtotal)}</span>
                </div>
                {completedOrder.discount > 0 && (
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatINR(completedOrder.discount)}</span>
                  </div>
                )}
                {(completedOrder.gst_amount ?? 0) > 0 && (
                  <div className="flex justify-between">
                    <span>GST ({completedOrder.gst_rate ?? 0}%)</span>
                    <span>{formatINR(completedOrder.gst_amount ?? 0)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm pt-1">
                  <span>TOTAL ({completedOrder.payment_method})</span>
                  <span>{formatINR(completedOrder.total)}</span>
                </div>
              </div>
              <div className="border-t border-dashed border-slate-300 my-2" />
              <p className="text-center text-[11px] text-slate-500">
                {shopSettings?.receipt_footer || "Thank you! Visit Again!"}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              {onPrintBluetooth && printerConnected && (
                <button
                  type="button"
                  onClick={() => onPrintBluetooth(completedOrder)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 py-2.5 px-3 text-xs font-semibold text-white hover:bg-sky-700 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>BT Print</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => handleBrowserPrint(completedOrder)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setCompletedOrder(null)}
                className="flex-1 rounded-xl bg-slate-900 py-2.5 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                New Bill
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
