import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useTranslation } from "react-i18next";
import { User, Mail, Phone, MapPin, CalendarHeart, Edit3, Save, X, Users } from "lucide-react";
import {
  fetchCustomerProfile,
  updateCustomerProfile,
  selectCustomerProfile,
} from "@/store/customerSlice";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastProvider";

export default function CustomerProfilePanel() {
  const dispatch = useDispatch();
  const { t, i18n } = useTranslation("marketplace");
  const { user, refresh: refreshAuth } = useAuth();
  const { showToast } = useToast();
  const profile = useSelector(selectCustomerProfile);

  const dateLocale = i18n.language === "hi" ? "hi-IN" : "en-IN";
  const getEventTypeLabel = (type) => {
    if (type === "Engagement") return t("customerPortal.profile.eventTypes.engagement");
    if (type === "Reception") return t("customerPortal.profile.eventTypes.reception");
    if (type === "Birthday") return t("customerPortal.profile.eventTypes.birthday");
    if (type === "Corporate") return t("customerPortal.profile.eventTypes.corporate");
    if (type === "Other") return t("customerPortal.profile.eventTypes.other");
    return t("customerPortal.profile.eventTypes.wedding");
  };

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    avatar: "",
    upcomingEventDate: "",
    eventType: "Wedding",
    partnerName: "",
    guestEstimate: "",
    street: "",
    city: "",
    state: "",
    pincode: "",
    notes: "",
  });

  useEffect(() => {
    if (user && !profile) {
      dispatch(fetchCustomerProfile());
    }
  }, [user, profile, dispatch]);

  useEffect(() => {
    if (profile || user) {
      setForm({
        fullName: profile?.fullName || user?.name || "",
        phone: profile?.phone || user?.phone || "",
        avatar: profile?.avatar || user?.avatar || "",
        upcomingEventDate: profile?.upcomingEventDate || "",
        eventType: profile?.eventType || "Wedding",
        partnerName: profile?.partnerName || "",
        guestEstimate: profile?.guestEstimate ? String(profile.guestEstimate) : "",
        street: profile?.address?.street || "",
        city: profile?.address?.city || "",
        state: profile?.address?.state || "",
        pincode: profile?.address?.pincode || "",
        notes: profile?.notes || "",
      });
    }
  }, [profile, user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await dispatch(
        updateCustomerProfile({
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          avatar: form.avatar.trim(),
          upcomingEventDate: form.upcomingEventDate.trim(),
          eventType: form.eventType,
          partnerName: form.partnerName.trim(),
          guestEstimate: Number(form.guestEstimate || 0),
          address: {
            street: form.street.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            pincode: form.pincode.trim(),
            country: "India",
          },
          notes: form.notes.trim(),
        })
      );
      if (updateCustomerProfile.fulfilled.match(res)) {
        await refreshAuth?.();
        showToast(t("customerPortal.profile.toasts.updateSuccess"), "success");
        setEditing(false);
      } else {
        showToast(res.payload || t("customerPortal.profile.toasts.updateError"), "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const displayName = profile?.fullName || user?.name || t("customerPortal.profile.memberFallback");
  const displayAvatar = profile?.avatar || user?.avatar || "";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="bg-white rounded-3xl border border-brand-100 shadow-xs p-5 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-brand-100">
        <div className="flex items-center gap-4">
          {displayAvatar ? (
            <img
              src={displayAvatar}
              alt={displayName}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-brand-200 shadow-xs shrink-0"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-brand-500 to-wine text-white flex items-center justify-center font-serif font-bold text-2xl shadow-sm shrink-0">
              {initials || "B"}
            </div>
          )}

          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
              {t("customerPortal.profile.eyebrow")}
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-ink">{displayName}</h2>
            <p className="text-xs sm:text-sm text-muted">{profile?.email || user?.email}</p>
            {profile?.upcomingEventDate && (
              <span className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-brand-700 border border-rose-200 text-xs font-bold">
                <CalendarHeart className="w-3.5 h-3.5" />
                {t("customerPortal.profile.eventOnDate", {
                  eventType: getEventTypeLabel(profile.eventType || "Wedding"),
                  date: new Date(`${profile.upcomingEventDate}T00:00:00`).toLocaleDateString(dateLocale, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }),
                })}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-brand-200 bg-brand-50/60 hover:bg-brand-100 text-brand-800 text-xs sm:text-sm font-bold transition cursor-pointer"
        >
          {editing ? (
            <>
              <X className="w-4 h-4" /> {t("customerPortal.profile.actions.cancel")}
            </>
          ) : (
            <>
              <Edit3 className="w-4 h-4" /> {t("customerPortal.profile.actions.editProfile")}
            </>
          )}
        </button>
      </div>

      {!editing ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-surface border border-brand-100 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-brand-600" /> {t("customerPortal.profile.fields.fullName")}
            </span>
            <p className="font-semibold text-sm text-ink m-0">{displayName}</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface border border-brand-100 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-brand-600" /> {t("customerPortal.profile.fields.emailAddress")}
            </span>
            <p className="font-semibold text-sm text-ink m-0 truncate">{profile?.email || user?.email || "—"}</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface border border-brand-100 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-brand-600" /> {t("customerPortal.profile.fields.phoneNumber")}
            </span>
            <p className="font-semibold text-sm text-ink m-0">
              {profile?.phone || user?.phone || t("customerPortal.profile.notAddedYet")}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-surface border border-brand-100 space-y-1 sm:col-span-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-brand-600" /> {t("customerPortal.profile.fields.address")}
            </span>
            <p className="font-semibold text-sm text-ink m-0">
              {profile?.formattedAddress || t("customerPortal.profile.addressPlaceholderPrompt")}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-surface border border-brand-100 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-brand-600" /> {t("customerPortal.profile.fields.eventAndGuests")}
            </span>
            <p className="font-semibold text-sm text-ink m-0">
              {getEventTypeLabel(profile?.eventType || "Wedding")}
              {profile?.guestEstimate > 0
                ? t("customerPortal.profile.guestEstimateTag", { count: profile.guestEstimate })
                : ""}
              {profile?.partnerName ? ` (${profile.partnerName})` : ""}
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.fullNameLabel")}
              </label>
              <input
                required
                type="text"
                value={form.fullName}
                onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.phoneLabel")}
              </label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder={t("customerPortal.profile.form.phonePlaceholder")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.eventDateLabel")}
              </label>
              <input
                type="date"
                value={form.upcomingEventDate}
                onChange={(e) => setForm((p) => ({ ...p, upcomingEventDate: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.eventTypeLabel")}
              </label>
              <select
                value={form.eventType}
                onChange={(e) => setForm((p) => ({ ...p, eventType: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm bg-white"
              >
                <option value="Wedding">{t("customerPortal.profile.eventTypes.wedding")}</option>
                <option value="Engagement">{t("customerPortal.profile.eventTypes.engagement")}</option>
                <option value="Reception">{t("customerPortal.profile.eventTypes.reception")}</option>
                <option value="Birthday">{t("customerPortal.profile.eventTypes.birthday")}</option>
                <option value="Corporate">{t("customerPortal.profile.eventTypes.corporate")}</option>
                <option value="Other">{t("customerPortal.profile.eventTypes.other")}</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.partnerNameLabel")}
              </label>
              <input
                type="text"
                value={form.partnerName}
                onChange={(e) => setForm((p) => ({ ...p, partnerName: e.target.value }))}
                placeholder={t("customerPortal.profile.form.partnerNamePlaceholder")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.guestEstimateLabel")}
              </label>
              <input
                type="number"
                min={0}
                value={form.guestEstimate}
                onChange={(e) => setForm((p) => ({ ...p, guestEstimate: e.target.value }))}
                placeholder={t("customerPortal.profile.form.guestEstimatePlaceholder")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.streetLabel")}
              </label>
              <input
                type="text"
                value={form.street}
                onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
                placeholder={t("customerPortal.profile.form.streetPlaceholder")}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.cityLabel")}
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-ink block mb-1">
                  {t("customerPortal.profile.form.stateLabel")}
                </label>
                <input
                  type="text"
                  value={form.state}
                  onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink block mb-1">
                  {t("customerPortal.profile.form.pincodeLabel")}
                </label>
                <input
                  type="text"
                  value={form.pincode}
                  onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-ink block mb-1">
                {t("customerPortal.profile.form.avatarLabel")}
              </label>
              <input
                type="url"
                value={form.avatar}
                onChange={(e) => setForm((p) => ({ ...p, avatar: e.target.value }))}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-ink text-xs sm:text-sm font-semibold hover:bg-gray-50 cursor-pointer"
            >
              {t("customerPortal.profile.actions.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? t("customerPortal.profile.actions.saving") : t("customerPortal.profile.actions.saveProfile")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
