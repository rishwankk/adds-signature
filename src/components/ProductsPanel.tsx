"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  CupSoda,
  X,
  Check,
  Loader2,
  AlertCircle,
  Tag,
  RefreshCw,
} from "lucide-react";
import type { Category, Product } from "@/types/pos";
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  formatINR,
  getCategoryBadgeClass,
  getCategoryDotClass,
  updateProduct,
} from "@/lib/pos-data";

interface ProductsPanelProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  dataSource: "supabase" | "local";
  dbError?: string | null;
  onRefresh: () => Promise<void>;
}

interface ProductFormState {
  name: string;
  category: string;
  price: string;
  is_available: boolean;
}

const INITIAL_FORM: ProductFormState = {
  name: "",
  category: "",
  price: "",
  is_available: true,
};

export default function ProductsPanel({
  products,
  categories,
  loading,
  dataSource,
  dbError,
  onRefresh,
}: ProductsPanelProps) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline new category creation
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  // Manage Categories modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catInput, setCatInput] = useState("");
  const [catSaving, setCatSaving] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  const categoryNames = useMemo(() => {
    const names = new Set<string>(categories.map((c) => c.name));
    products.forEach((p) => {
      if (p.category) names.add(p.category);
    });
    return Array.from(names);
  }, [categories, products]);

  const inStockCount = useMemo(
    () => products.filter((p) => p.is_available).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCategory = selectedCategory === "All" || p.category === selectedCategory;
      const matchesSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, search]);

  function openAddModal() {
    setEditingProduct(null);
    setForm({
      ...INITIAL_FORM,
      category: categoryNames[0] || "",
    });
    setErrorMsg(null);
    setAddingCategory(categoryNames.length === 0);
    setNewCategoryName("");
    setModalOpen(true);
  }

  function openEditModal(product: Product) {
    setEditingProduct(product);
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      is_available: product.is_available,
    });
    setErrorMsg(null);
    setAddingCategory(false);
    setModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const parsedPrice = Number(form.price);

    if (!trimmedName) {
      setErrorMsg("Please enter a product name.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setErrorMsg("Please enter a valid price in ₹.");
      return;
    }

    let targetCategory = form.category.trim();
    if (addingCategory && newCategoryName.trim()) {
      setSaving(true);
      const catRes = await createCategory(newCategoryName);
      if (catRes.error) {
        setSaving(false);
        setErrorMsg(catRes.error);
        return;
      }
      targetCategory = catRes.data?.name || newCategoryName.trim();
    }

    if (!targetCategory) {
      setErrorMsg("Please select or create a category.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    const payload = {
      name: trimmedName,
      category: targetCategory,
      price: parsedPrice,
      is_available: form.is_available,
    };

    const result = editingProduct
      ? await updateProduct(editingProduct.id, payload)
      : await createProduct(payload);

    setSaving(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    setModalOpen(false);
    await onRefresh();
  }

  async function handleAddCategory() {
    if (!newCategoryName.trim()) return;
    setSaving(true);
    const res = await createCategory(newCategoryName);
    setSaving(false);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (res.data) {
      setForm((prev) => ({ ...prev, category: res.data!.name }));
    }
    setNewCategoryName("");
    setAddingCategory(false);
    await onRefresh();
  }

  async function handleToggleAvailability(product: Product) {
    await updateProduct(product.id, { is_available: !product.is_available });
    await onRefresh();
  }

  async function handleDelete(id: string) {
    await deleteProduct(id);
    setConfirmDeleteId(null);
    await onRefresh();
  }

  async function handleRefreshClick() {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  }

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Header & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Product Menu
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium">{products.length} items</span>
            <span>•</span>
            <span className="text-emerald-700 font-semibold">{inStockCount} in stock</span>
            {products.length - inStockCount > 0 && (
              <>
                <span>•</span>
                <span className="text-rose-600 font-semibold">
                  {products.length - inStockCount} out
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshClick}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            title="Sync menu from database"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setCatError(null);
              setCatInput("");
              setCatModalOpen(true);
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Tag className="h-4 w-4" />
            <span>Categories</span>
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 active:scale-[0.99] transition cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* DB / Sync warning if any */}
      {(dataSource === "local" || dbError) && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900">
          <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold">Not synced across devices (Local Only):</span>{" "}
            {dbError ||
              "Supabase environment variables are missing or invalid on this host. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY and redeploy."}
          </div>
        </div>
      )}

      {/* Search + Category Filter Pills */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search juice, shake, or category..."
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
          {["All", ...categoryNames].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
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

      {/* Product Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading menu...</span>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-500">
            <CupSoda className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            {products.length === 0 ? "No products added yet" : "No matching products"}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {products.length === 0
              ? "Add your categories and products to build your menu."
              : "Try clearing your search or switching the category filter."}
          </p>
          {products.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Product</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredProducts.map((product) => (
            <div
              key={product.id}
              className={`rounded-2xl border bg-white p-4 flex flex-col justify-between gap-3 transition ${
                product.is_available
                  ? "border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300"
                  : "border-slate-200/80 bg-slate-50/70 opacity-75"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getCategoryBadgeClass(
                      product.category
                    )}`}
                  >
                    {product.category}
                  </span>
                  <h3 className="mt-2 font-bold text-slate-900 truncate">{product.name}</h3>
                </div>
                <span className="text-lg font-extrabold text-slate-900 shrink-0">
                  {formatINR(product.price)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleAvailability(product)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    product.is_available
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-rose-50 text-rose-700 border border-rose-200"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      product.is_available ? "bg-emerald-500" : "bg-rose-500"
                    }`}
                  />
                  {product.is_available ? "Available" : "Out of Stock"}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(product)}
                    className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                    title="Edit product"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>

                  {confirmDeleteId === product.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(product.id)}
                        className="rounded-xl bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-xl bg-slate-100 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.id)}
                      className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                      title="Delete product"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="animate-sheet-in sm:animate-pop-in w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingProduct ? "Edit Product" : "Add New Product"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Fresh Mango Juice"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Category *</label>
                  <button
                    type="button"
                    onClick={() => setAddingCategory((v) => !v)}
                    className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {addingCategory ? "Cancel" : "+ New Category"}
                  </button>
                </div>

                {addingCategory ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New category name"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      disabled={saving}
                      className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <select
                    value={form.category}
                    onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                  >
                    {categoryNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Price (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.price}
                  onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="e.g., 80"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 cursor-pointer">
                <span className="text-sm font-medium text-slate-700">Available for Billing</span>
                <input
                  type="checkbox"
                  checked={form.is_available}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, is_available: e.target.checked }))
                  }
                  className="h-4 w-4 accent-slate-900"
                />
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editingProduct ? "Update Product" : "Save Product"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4">
          <div className="animate-sheet-in sm:animate-pop-in w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl space-y-4 max-h-[85dvh] flex flex-col">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Manage Categories</h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {catError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-medium text-rose-700">
                {catError}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!catInput.trim()) return;
                setCatSaving(true);
                setCatError(null);
                const res = await createCategory(catInput);
                setCatSaving(false);
                if (res.error) {
                  setCatError(res.error);
                  return;
                }
                setCatInput("");
                await onRefresh();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={catInput}
                onChange={(e) => setCatInput(e.target.value)}
                placeholder="New category (e.g., Falooda)"
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                disabled={catSaving || !catInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                {catSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Add</span>
              </button>
            </form>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {categories.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-6">No categories yet.</p>
              ) : (
                categories.map((cat) => {
                  const count = products.filter((p) => p.category === cat.name).length;
                  return (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold truncate ${getCategoryBadgeClass(
                            cat.name
                          )}`}
                        >
                          {cat.name}
                        </span>
                        <span className="text-xs text-slate-500 shrink-0">
                          {count} {count === 1 ? "item" : "items"}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          setCatSaving(true);
                          setCatError(null);
                          const res = await deleteCategory(cat.id);
                          setCatSaving(false);
                          if (res.error) {
                            setCatError(res.error);
                            return;
                          }
                          if (selectedCategory === cat.name) {
                            setSelectedCategory("All");
                          }
                          await onRefresh();
                        }}
                        disabled={catSaving}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                        title={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
