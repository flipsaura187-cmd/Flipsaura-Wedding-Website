"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ItemForm from "@/components/admin/ItemForm";
import api from "@/api/axios";

const PAGE_SIZE = 25;

export default function AdminItems() {
  const { t } = useTranslation("dashboard");
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    setLoadError("");
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(PAGE_SIZE));
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (selectedCategory) params.set("category", selectedCategory);

    api
      .get(`/api/items?${params.toString()}`)
      .then((r) => r.data)
      .then((j) => {
        if (j?.ok) {
          const list = j.data?.items || [];
          const tot = typeof j.data?.total === "number" ? j.data.total : list.length;
          const pages = typeof j.data?.totalPages === "number" ? Math.max(1, j.data.totalPages) : Math.max(1, Math.ceil(tot / PAGE_SIZE));
          setItems(list);
          setTotal(tot);
          setTotalPages(pages);
        }
      })
      .catch((err) => {
        setLoadError(err?.response?.data?.error || err?.message || "Failed to load items.");
      })
      .finally(() => setLoading(false));
  }, [page, debouncedSearch, selectedCategory]);

  const cate = () => {
    api
      .get("/api/categories")
      .then((r) => r.data)
      .then((j) => j.ok && setCategories(j.data.categories || []))
      .catch(() => {});
  };

  useEffect(() => {
    cate();
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleItems = useMemo(() => {
    if (statusFilter === "active") return items.filter((it) => it.active !== false);
    if (statusFilter === "inactive") return items.filter((it) => it.active === false);
    return items;
  }, [items, statusFilter]);

  const remove = async (id) => {
    if (!confirm(t("admin.items.confirmDelete"))) return;
    await api.delete(`/api/items/${id}`);
    load();
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleCreate = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingItem(null);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">{t("admin.items.title")}</h1>
          <p className="text-sm text-muted mt-0.5">{t("admin.items.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-sm transition"
        >
          + {t("admin.items.addNew")}
        </button>
      </div>

      {/* Search, Category & Status Filter Bar */}
      <div className="bg-white rounded-2xl border border-brand-100 p-4 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items by title..."
            aria-label="Search items by title"
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl border border-brand-200 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-300"
          />
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="px-3.5 py-2 rounded-xl border border-brand-200 text-sm text-ink bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id || c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3.5 py-2 rounded-xl border border-brand-200 text-sm text-ink bg-white focus:outline-none focus:ring-2 focus:ring-brand-300"
          >
            <option value="all">All Status</option>
            <option value="active">{t("admin.common.active")}</option>
            <option value="inactive">{t("admin.common.inactive")}</option>
          </select>
        </div>
        <div className="text-xs font-semibold text-muted whitespace-nowrap">
          {loading ? "Loading..." : `Total: ${total} items (Page ${page} of ${totalPages})`}
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={load}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-brand-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-ink/80">
            <thead className="bg-surface text-xs font-semibold text-muted uppercase tracking-wider border-b border-brand-100">
              <tr>
                <th className="px-5 py-4">{t("admin.items.cols.title")}</th>
                <th className="px-5 py-4">{t("admin.items.cols.price")}</th>
                <th className="px-5 py-4">{t("admin.items.cols.city")}</th>
                <th className="px-5 py-4">{t("admin.items.cols.active")}</th>
                <th className="px-5 py-4 text-right">{t("admin.items.cols.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-100/70">
              {loading && visibleItems.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-muted">
                    {t("admin.items.loading")}
                  </td>
                </tr>
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-muted">
                    {t("admin.items.empty")}
                  </td>
                </tr>
              ) : (
                visibleItems.map((it) => (
                  <tr key={it._id} className="hover:bg-brand-50/30 transition-colors">
                    <td className="px-5 py-4 font-semibold text-ink">
                      {it.title}
                    </td>
                    <td className="px-5 py-4 font-bold text-ink font-sans whitespace-nowrap">
                      ₹{it.price?.toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-4 text-ink/70">
                      {it.city || "—"}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          it.active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {it.active ? t("admin.common.active") : t("admin.common.inactive")}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(it)}
                        className="px-3 py-1 rounded-lg border border-brand-200 text-ink hover:bg-brand-50 text-xs font-semibold transition"
                      >
                        {t("admin.common.edit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(it._id)}
                        className="px-3 py-1 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-semibold transition"
                      >
                        {t("admin.common.delete")}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-brand-100 bg-surface/50 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">
              Showing {visibleItems.length} of {total} items
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-brand-200 bg-white text-xs font-semibold text-ink hover:bg-brand-50 disabled:opacity-40 transition"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-ink px-2">
                Page {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-brand-200 bg-white text-xs font-semibold text-ink hover:bg-brand-50 disabled:opacity-40 transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 bg-ink/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[90vh] overflow-y-auto border border-brand-100 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModal}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-surface hover:bg-brand-50 text-muted hover:text-ink flex items-center justify-center text-sm font-bold transition"
            >
              ✕
            </button>
            <ItemForm
              key={editingItem?._id || "new"}
              initialData={editingItem}
              onSaved={closeModal}
              categories={categories}
            />
          </div>
        </div>
      )}
    </div>
  );
}
