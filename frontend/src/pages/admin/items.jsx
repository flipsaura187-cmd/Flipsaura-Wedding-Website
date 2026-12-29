"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import ItemForm from "@/components/admin/ItemForm";
import api from "@/api/axios";

const PAGE_SIZE = 20;

export default function AdminItems() {
  const { t } = useTranslation("dashboard");
  const [items, setItems] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");

  const reqSeqRef = useRef(0);

  // Debounce search input and reset to page 1 on search change
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== next) {
          setPage(1);
        }
        return next;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(
    (targetPage = page, targetSearch = debouncedSearch, targetCategory = selectedCategory) => {
      const seq = ++reqSeqRef.current;
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(targetPage),
        limit: String(PAGE_SIZE),
      });
      if (targetSearch) params.set("q", targetSearch);
      if (targetCategory) params.set("category", targetCategory);

      api
        .get(`/api/items?${params.toString()}`)
        .then((r) => r.data)
        .then((j) => {
          if (seq !== reqSeqRef.current) return;
          if (j?.ok) {
            const list = j.data?.items || [];
            const nextTotal = Number(j.data?.total ?? list.length) || 0;
            const nextTotalPages = Math.max(1, Number(j.data?.totalPages) || 1);
            setItems(list);
            setTotal(nextTotal);
            setTotalPages(nextTotalPages);
            if (targetPage > nextTotalPages) {
              setPage(nextTotalPages);
            }
          } else {
            setError(j?.error || "Failed to load items.");
          }
        })
        .catch((err) => {
          if (seq !== reqSeqRef.current) return;
          setError(err?.response?.data?.error || err?.message || "Failed to load items.");
        })
        .finally(() => {
          if (seq === reqSeqRef.current) {
            setLoading(false);
          }
        });
    },
    [page, debouncedSearch, selectedCategory]
  );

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
    load(page, debouncedSearch, selectedCategory);
  }, [load, page, debouncedSearch, selectedCategory]);

  const remove = async (id) => {
    if (!confirm(t("admin.items.confirmDelete"))) return;
    try {
      await api.delete(`/api/items/${id}`);
      if (items.length === 1 && page > 1) {
        setPage((p) => Math.max(1, p - 1));
      } else {
        load(page, debouncedSearch, selectedCategory);
      }
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || "Failed to delete item.");
    }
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
    load(page, debouncedSearch, selectedCategory);
  };

  const handleCategoryChange = (e) => {
    setSelectedCategory(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedCategory("");
    setPage(1);
  };

  const hasActiveFilters = Boolean(searchInput.trim() || selectedCategory);
  const startIdx = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIdx = total === 0 ? 0 : Math.min(total, (page - 1) * PAGE_SIZE + items.length);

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

      {/* Compact Search, Category Filter & Count Bar */}
      <div className="bg-white rounded-2xl border border-brand-100 shadow-sm p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search items by title, city, or description..."
            aria-label="Search items"
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-brand-200 bg-surface/50 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
          <select
            value={selectedCategory}
            onChange={handleCategoryChange}
            aria-label="Filter by category"
            className="md:w-64 px-3.5 py-2.5 rounded-xl border border-brand-200 bg-surface/50 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id || cat.slug} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-4 py-2.5 rounded-xl border border-brand-200 text-ink hover:bg-brand-50 text-xs font-semibold whitespace-nowrap transition"
            >
              Clear Filters
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            {loading
              ? t("admin.items.loading")
              : total === 0
              ? "Showing 0 items"
              : `Showing ${startIdx}–${endIdx} of ${total} items`}
          </span>
          {total > 0 && (
            <span>
              Page {page} of {totalPages}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => load(page, debouncedSearch, selectedCategory)}
            className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 transition"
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
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-muted">
                    {t("admin.items.loading")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-muted">
                    {hasActiveFilters
                      ? "No items match your current search or category filter."
                      : t("admin.items.empty")}
                  </td>
                </tr>
              ) : (
                items.map((it) => (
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
        {total > 0 && (
          <div className="px-5 py-4 border-t border-brand-100 bg-surface/40 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-muted">
              Showing {startIdx}–{endIdx} of {total} items
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 rounded-lg border border-brand-200 bg-white text-xs font-semibold text-ink hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Previous
              </button>
              <span className="text-xs font-semibold text-ink px-2">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3.5 py-1.5 rounded-lg border border-brand-200 bg-white text-xs font-semibold text-ink hover:bg-brand-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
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
