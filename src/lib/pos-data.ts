import { getSupabaseClient } from "@/lib/supabase";
import type { CartItem, Category, Order, OrderItem, PaymentMethod, Product, ShopSettings } from "@/types/pos";

const LOCAL_PRODUCTS_KEY = "adss_pos_products";
const LOCAL_CATEGORIES_KEY = "adss_pos_categories";
const LOCAL_ORDERS_KEY = "adss_pos_orders";
const LOCAL_SETTINGS_KEY = "adss_pos_settings";

export const DEFAULT_SETTINGS: ShopSettings = {
  id: 1,
  shop_name: "ADSS Signature Food Studio",
  tagline: "Fresh Juices & Food Studio",
  show_tagline: false,
  phone: "",
  address: "",
  receipt_footer: "Thank you! Visit Again!",
  printer_width: "58mm",
  gst_enabled: false,
  gst_rate: 5,
  gst_number: "",
  pos_password: "password",
};

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "cat-1", name: "Fresh Juices", sort_order: 1 },
  { id: "cat-2", name: "Milkshakes", sort_order: 2 },
  { id: "cat-3", name: "Smoothies", sort_order: 3 },
  { id: "cat-4", name: "Mojitos & Coolers", sort_order: 4 },
  { id: "cat-5", name: "Snacks & Bites", sort_order: 5 },
];

export const SAMPLE_PRODUCTS: Omit<Product, "id" | "created_at">[] = [
  { name: "Fresh Watermelon Juice", category: "Fresh Juices", price: 60, is_available: true },
  { name: "Sweet Lime (Mosambi) Juice", category: "Fresh Juices", price: 70, is_available: true },
  { name: "Fresh Pomegranate Juice", category: "Fresh Juices", price: 110, is_available: true },
  { name: "Mango Thick Shake", category: "Milkshakes", price: 110, is_available: true },
  { name: "Oreo Crunch Shake", category: "Milkshakes", price: 120, is_available: true },
  { name: "Avocado Honey Smoothie", category: "Smoothies", price: 140, is_available: true },
  { name: "Virgin Mint Mojito", category: "Mojitos & Coolers", price: 80, is_available: true },
  { name: "Blue Lagoon Cooler", category: "Mojitos & Coolers", price: 85, is_available: true },
  { name: "Veg Club Sandwich", category: "Snacks & Bites", price: 95, is_available: true },
];

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount);
  const value = Number.isFinite(num) ? num : 0;
  return `₹${value.toFixed(value % 1 === 0 ? 0 : 2)}`;
}

export function getCategoryBadgeClass(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("juice")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (lower.includes("shake")) return "bg-amber-50 text-amber-700 border-amber-200";
  if (lower.includes("smoothie")) return "bg-violet-50 text-violet-700 border-violet-200";
  if (lower.includes("mojito") || lower.includes("cooler")) return "bg-sky-50 text-sky-700 border-sky-200";
  if (lower.includes("snack") || lower.includes("bite")) return "bg-orange-50 text-orange-700 border-orange-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export function getCategoryDotClass(category: string): string {
  const lower = category.toLowerCase();
  if (lower.includes("juice")) return "bg-emerald-500";
  if (lower.includes("shake")) return "bg-amber-500";
  if (lower.includes("smoothie")) return "bg-violet-500";
  if (lower.includes("mojito") || lower.includes("cooler")) return "bg-sky-500";
  if (lower.includes("snack") || lower.includes("bite")) return "bg-orange-500";
  return "bg-slate-400";
}

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchCategories(): Promise<{ data: Category[]; source: "supabase" | "local"; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: readLocal(LOCAL_CATEGORIES_KEY, DEFAULT_CATEGORIES), source: "local" };
  }

  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return {
      data: readLocal(LOCAL_CATEGORIES_KEY, DEFAULT_CATEGORIES),
      source: "local",
      error: error.message,
    };
  }

  const list = (data as Category[]) ?? [];
  writeLocal(LOCAL_CATEGORIES_KEY, list);
  return { data: list, source: "supabase" };
}

export async function createCategory(name: string): Promise<{ data?: Category; error?: string }> {
  const trimmed = name.trim();
  if (!trimmed) return { error: "Category name is required" };

  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocal<Category[]>(LOCAL_CATEGORIES_KEY, DEFAULT_CATEGORIES);
    const created: Category = {
      id: `cat-${Date.now()}`,
      name: trimmed,
      sort_order: current.length + 1,
    };
    writeLocal(LOCAL_CATEGORIES_KEY, [...current, created]);
    return { data: created };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({ name: trimmed, sort_order: 99 })
    .select()
    .single();

  if (error) return { error: error.message };
  return { data: data as Category };
}

export async function deleteCategory(id: string): Promise<{ error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase || id.startsWith("cat-")) {
    const current = readLocal<Category[]>(LOCAL_CATEGORIES_KEY, DEFAULT_CATEGORIES);
    writeLocal(
      LOCAL_CATEGORIES_KEY,
      current.filter((c) => c.id !== id)
    );
    return {};
  }

  const { error } = await supabase.from("categories").delete().eq("id", id);
  return error ? { error: error.message } : {};
}

export async function fetchProducts(): Promise<{ data: Product[]; source: "supabase" | "local"; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: readLocal<Product[]>(LOCAL_PRODUCTS_KEY, []), source: "local" };
  }

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .order("category", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return {
      data: readLocal<Product[]>(LOCAL_PRODUCTS_KEY, []),
      source: "local",
      error: error.message,
    };
  }

  const normalized = ((data ?? []) as Product[]).map((p) => ({
    ...p,
    price: Number(p.price),
  }));
  writeLocal(LOCAL_PRODUCTS_KEY, normalized);
  return { data: normalized, source: "supabase" };
}

export async function createProduct(
  input: Omit<Product, "id" | "created_at">
): Promise<{ data?: Product; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocal<Product[]>(LOCAL_PRODUCTS_KEY, []);
    const created: Product = {
      ...input,
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      created_at: new Date().toISOString(),
    };
    writeLocal(LOCAL_PRODUCTS_KEY, [created, ...current]);
    return { data: created };
  }

  const { data, error } = await supabase
    .from("products")
    .insert({
      name: input.name.trim(),
      category: input.category,
      price: Number(input.price),
      image_url: input.image_url?.trim() || null,
      is_available: input.is_available,
    })
    .select()
    .single();

  if (error) return { error: error.message };
  const row = data as Product;
  return { data: { ...row, price: Number(row.price) } };
}

export async function updateProduct(
  id: string,
  patch: Partial<Omit<Product, "id" | "created_at">>
): Promise<{ data?: Product; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocal<Product[]>(LOCAL_PRODUCTS_KEY, []);
    let updated: Product | undefined;
    const next = current.map((p) => {
      if (p.id === id) {
        updated = { ...p, ...patch };
        return updated;
      }
      return p;
    });
    writeLocal(LOCAL_PRODUCTS_KEY, next);
    return updated ? { data: updated } : { error: "Product not found" };
  }

  const { data, error } = await supabase
    .from("products")
    .update({
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.price !== undefined ? { price: Number(patch.price) } : {}),
      ...(patch.image_url !== undefined ? { image_url: patch.image_url?.trim() || null } : {}),
      ...(patch.is_available !== undefined ? { is_available: patch.is_available } : {}),
    })
    .eq("id", id)
    .select()
    .single();

  if (error) return { error: error.message };
  const row = data as Product;
  return { data: { ...row, price: Number(row.price) } };
}

export async function deleteProduct(id: string): Promise<{ error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocal<Product[]>(LOCAL_PRODUCTS_KEY, []);
    writeLocal(
      LOCAL_PRODUCTS_KEY,
      current.filter((p) => p.id !== id)
    );
    return {};
  }

  const { error } = await supabase.from("products").delete().eq("id", id);
  return error ? { error: error.message } : {};
}

export async function seedSampleProducts(): Promise<{ data?: Product[]; error?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    const current = readLocal<Product[]>(LOCAL_PRODUCTS_KEY, []);
    const seeded: Product[] = SAMPLE_PRODUCTS.map((item, idx) => ({
      ...item,
      id: `prod-seed-${Date.now()}-${idx}`,
      created_at: new Date().toISOString(),
    }));
    const combined = [...current, ...seeded];
    writeLocal(LOCAL_PRODUCTS_KEY, combined);
    return { data: combined };
  }

  const { data, error } = await supabase
    .from("products")
    .insert(
      SAMPLE_PRODUCTS.map((item) => ({
        name: item.name,
        category: item.category,
        price: item.price,
        is_available: item.is_available,
      }))
    )
    .select();

  if (error) return { error: error.message };
  return {
    data: ((data ?? []) as Product[]).map((p) => ({ ...p, price: Number(p.price) })),
  };
}

function getTodayPrefix(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `ADSS-${yy}${mm}${dd}-`;
}

async function getNextOrderNumber(supabase: ReturnType<typeof getSupabaseClient>): Promise<string> {
  const prefix = getTodayPrefix();

  if (!supabase) {
    const existing = readLocal<Order[]>(LOCAL_ORDERS_KEY, []);
    const used = new Set(existing.map((o) => o.order_number));
    let seq = existing.filter((o) => o.order_number.startsWith(prefix)).length + 1;
    while (used.has(`${prefix}${String(seq).padStart(4, "0")}`)) {
      seq += 1;
    }
    return `${prefix}${String(seq).padStart(4, "0")}`;
  }

  const { data } = await supabase
    .from("orders")
    .select("order_number")
    .like("order_number", `${prefix}%`);

  const used = new Set(((data ?? []) as { order_number: string }[]).map((r) => r.order_number));
  let seq = used.size + 1;
  while (used.has(`${prefix}${String(seq).padStart(4, "0")}`)) {
    seq += 1;
  }
  return `${prefix}${String(seq).padStart(4, "0")}`;
}

export async function createOrder(params: {
  items: CartItem[];
  discount: number;
  gstRate?: number;
  paymentMethod: PaymentMethod;
}): Promise<{ data?: Order; source?: "supabase" | "local"; error?: string }> {
  const { items, discount, gstRate = 0, paymentMethod } = params;
  if (items.length === 0) return { error: "Cart is empty" };

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const safeDiscount = Math.min(Math.max(0, discount || 0), subtotal);
  const taxable = Math.max(0, subtotal - safeDiscount);
  const safeGstRate = Math.max(0, gstRate || 0);
  const gstAmount = safeGstRate > 0 ? Number(((taxable * safeGstRate) / 100).toFixed(2)) : 0;
  const total = Math.max(0, Number((taxable + gstAmount).toFixed(2)));
  const supabase = getSupabaseClient();
  const orderNumber = await getNextOrderNumber(supabase);
  if (!supabase) {
    const orderId = `ord-${Date.now()}`;
    const orderItems: OrderItem[] = items.map((item, idx) => ({
      id: `oi-${Date.now()}-${idx}`,
      order_id: orderId,
      product_id: item.product.id,
      product_name: item.product.name,
      quantity: item.quantity,
      unit_price: item.product.price,
      line_total: item.product.price * item.quantity,
    }));
    const localOrder: Order = {
      id: orderId,
      order_number: orderNumber,
      subtotal,
      discount: safeDiscount,
      gst_rate: safeGstRate,
      gst_amount: gstAmount,
      total,
      payment_method: paymentMethod,
      status: "completed",
      created_at: new Date().toISOString(),
      items: orderItems,
    };
    const existing = readLocal<Order[]>(LOCAL_ORDERS_KEY, []);
    writeLocal(LOCAL_ORDERS_KEY, [localOrder, ...existing]);
    return { data: localOrder, source: "local" };
  }

  let { data: orderData, error: orderError } = await supabase
    .from("orders")
    .insert({
      order_number: orderNumber,
      subtotal,
      discount: safeDiscount,
      gst_rate: safeGstRate,
      gst_amount: gstAmount,
      total,
      payment_method: paymentMethod,
      status: "completed",
    })
    .select()
    .single();

  // Fallback if existing Supabase orders table doesn't have gst_rate/gst_amount columns yet
  if (orderError && /gst_/i.test(orderError.message)) {
    const retry = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        subtotal,
        discount: safeDiscount,
        total,
        payment_method: paymentMethod,
        status: "completed",
      })
      .select()
      .single();
    orderData = retry.data;
    orderError = retry.error;
  }

  if (orderError || !orderData) {
    return { error: orderError?.message || "Failed to save order" };
  }

  const insertedOrder = orderData as Order;

  const itemPayload = items.map((item) => ({
    order_id: insertedOrder.id,
    product_id: item.product.id.startsWith("prod-") ? null : item.product.id,
    product_name: item.product.name,
    quantity: item.quantity,
    unit_price: item.product.price,
    line_total: item.product.price * item.quantity,
  }));

  const { data: itemsData, error: itemsError } = await supabase
    .from("order_items")
    .insert(itemPayload)
    .select();

  if (itemsError) {
    return { error: itemsError.message };
  }

  return {
    data: {
      ...insertedOrder,
      subtotal: Number(insertedOrder.subtotal),
      discount: Number(insertedOrder.discount),
      gst_rate: Number(insertedOrder.gst_rate ?? safeGstRate),
      gst_amount: Number(insertedOrder.gst_amount ?? gstAmount),
      total: Number(insertedOrder.total),
      items: ((itemsData ?? []) as OrderItem[]).map((it) => ({
        ...it,
        unit_price: Number(it.unit_price),
        line_total: Number(it.line_total),
      })),
    },
    source: "supabase",
  };
}

export async function fetchOrders(): Promise<{
  data: Order[];
  source: "supabase" | "local";
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: readLocal<Order[]>(LOCAL_ORDERS_KEY, []), source: "local" };
  }

  const { data, error } = await supabase
    .from("orders")
    .select("*, items:order_items(*)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return {
      data: readLocal<Order[]>(LOCAL_ORDERS_KEY, []),
      source: "local",
      error: error.message,
    };
  }

  const normalized = ((data ?? []) as Order[]).map((ord) => ({
    ...ord,
    subtotal: Number(ord.subtotal),
    discount: Number(ord.discount),
    gst_rate: Number(ord.gst_rate ?? 0),
    gst_amount: Number(ord.gst_amount ?? 0),
    total: Number(ord.total),
    items: (ord.items ?? []).map((it) => ({
      ...it,
      unit_price: Number(it.unit_price),
      line_total: Number(it.line_total),
    })),
  }));

  writeLocal(LOCAL_ORDERS_KEY, normalized);
  return { data: normalized, source: "supabase" };
}

export async function fetchShopSettings(): Promise<{
  data: ShopSettings;
  source: "supabase" | "local";
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: readLocal<ShopSettings>(LOCAL_SETTINGS_KEY, DEFAULT_SETTINGS), source: "local" };
  }

  const { data, error } = await supabase
    .from("shop_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    return {
      data: { ...DEFAULT_SETTINGS, ...readLocal<ShopSettings>(LOCAL_SETTINGS_KEY, DEFAULT_SETTINGS) },
      source: "local",
      error: error?.message,
    };
  }

  const localSaved = readLocal<Partial<ShopSettings>>(LOCAL_SETTINGS_KEY, {});
  const merged: ShopSettings = {
    ...DEFAULT_SETTINGS,
    ...localSaved,
    ...(data as ShopSettings),
    show_tagline: Boolean((data as ShopSettings).show_tagline ?? localSaved.show_tagline ?? false),
    gst_enabled: Boolean((data as ShopSettings).gst_enabled ?? localSaved.gst_enabled ?? false),
    gst_rate: Number((data as ShopSettings).gst_rate ?? localSaved.gst_rate ?? 5),
    gst_number: (data as ShopSettings).gst_number ?? localSaved.gst_number ?? "",
    pos_password: (data as ShopSettings).pos_password ?? localSaved.pos_password ?? "password",
  };
  writeLocal(LOCAL_SETTINGS_KEY, merged);
  return {
    data: merged,
    source: "supabase",
  };
}

export async function saveShopSettings(
  settings: ShopSettings
): Promise<{ data?: ShopSettings; error?: string }> {
  writeLocal(LOCAL_SETTINGS_KEY, settings);

  const supabase = getSupabaseClient();
  if (!supabase) {
    return { data: settings };
  }

  let { data, error } = await supabase
    .from("shop_settings")
    .upsert({
      id: 1,
      shop_name: settings.shop_name.trim() || DEFAULT_SETTINGS.shop_name,
      tagline: settings.tagline.trim(),
      show_tagline: Boolean(settings.show_tagline),
      phone: settings.phone.trim(),
      address: settings.address.trim(),
      receipt_footer: settings.receipt_footer.trim() || DEFAULT_SETTINGS.receipt_footer,
      printer_width: settings.printer_width,
      gst_enabled: Boolean(settings.gst_enabled),
      gst_rate: Number(settings.gst_rate ?? 5),
      gst_number: (settings.gst_number ?? "").trim(),
      pos_password: settings.pos_password || DEFAULT_SETTINGS.pos_password,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error && /(show_tagline|gst_|pos_password)/i.test(error.message)) {
    const retry = await supabase
      .from("shop_settings")
      .upsert({
        id: 1,
        shop_name: settings.shop_name.trim() || DEFAULT_SETTINGS.shop_name,
        tagline: settings.tagline.trim(),
        phone: settings.phone.trim(),
        address: settings.address.trim(),
        receipt_footer: settings.receipt_footer.trim() || DEFAULT_SETTINGS.receipt_footer,
        printer_width: settings.printer_width,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) return { error: error.message };
  return { data: { ...settings, ...(data as ShopSettings) } };
}
