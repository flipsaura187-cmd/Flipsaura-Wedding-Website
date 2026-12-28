"use client";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "@/compat/navigation";
import Link from "@/compat/Link";
import { useAuth } from "@/context/AuthContext";
import GoogleSignInButton from "@/components/GoogleSignInButton";
import { uploadFile } from "@/lib/uploadHelper";
import { isCustomerOnlyApp } from "@/utils/nativeBridge";

export default function RegisterPage() {
  const { t } = useTranslation("auth");
  const { register, loginWithGoogle, completeGoogleRedirect } = useAuth();
  const router = useRouter();

  const [form, setForm] = useState({
    role: "user",
    name: "",
    email: "",
    phone: "",
    password: "",
    // Vendor specific fields
    businessName: "",
    ownerName: "",
    vendorType: "Individual",
    address: "",
    city: "",
    state: "",
    pincode: "",
    profilePhoto: "",
    coverPhoto: "",
  });

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const customerOnly = isCustomerOnlyApp();

  const navigateAfterGoogleSignup = (u) => {
    if (customerOnly) {
      router.push("/");
      return;
    }
    const role = String(u?.role || "").toLowerCase();
    router.push(
      role === "admin"
        ? "/admin/dashboard"
        : role === "vendor"
          ? "/vendor/dashboard"
          : "/"
    );
  };

  useEffect(() => {
    let active = true;
    completeGoogleRedirect()
      .then((u) => {
        if (active && u) navigateAfterGoogleSignup(u);
      })
      .catch((err) => {
        if (active && err?.message) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [completeGoogleRedirect]);

  const handleGoogleRegister = async () => {
    setError("");
    setGoogleBusy(true);
    try {
      const targetRole = form.role === "vendor" ? "vendor" : "user";
      const res = await loginWithGoogle(targetRole);
      if (!res.redirected && res.user) {
        navigateAfterGoogleSignup(res.user);
      }
    } catch (err) {
      setError(err.message || t("register.errors.googleFailed"));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleFileUpload = async (file, type) => {
    try {
      if (type === "profile") {
        setUploadingPhoto(true);
        const url = await uploadFile(file, "flipsaura/profiles");
        setForm((prev) => ({ ...prev, profilePhoto: url }));
      } else {
        setUploadingCover(true);
        const url = await uploadFile(file, "flipsaura/covers");
        setForm((prev) => ({ ...prev, coverPhoto: url }));
      }
    } catch (err) {
      setError(
        t("register.errors.uploadFailed", {
          type: type === "profile" ? t("register.uploadTypeLogo") : t("register.uploadTypeCover"),
          message: err.message,
        })
      );
    } finally {
      if (type === "profile") setUploadingPhoto(false);
      else setUploadingCover(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedEmail = (form.email || "").trim();
    const cleanPhone = (form.phone || "").replace(/^\+?91/, "").replace(/\D/g, "").slice(0, 10);

    if (!cleanPhone && !trimmedEmail) {
      setError(t("register.errors.phoneOrEmailRequired"));
      return;
    }
    if (cleanPhone && cleanPhone.length < 10) {
      setError(t("register.errors.invalidPhone"));
      return;
    }
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError(t("register.errors.invalidEmail"));
      return;
    }

    setBusy(true);

    try {
      const payload = {
        ...form,
        email: trimmedEmail,
        phone: cleanPhone,
        name: form.role === "vendor" ? (form.ownerName || form.name) : form.name,
      };

      await register(payload);

      // Redirect to login with the registered identifier pre-filled
      const nextParam = cleanPhone
        ? `&phone=${encodeURIComponent(cleanPhone)}`
        : trimmedEmail
          ? `&email=${encodeURIComponent(trimmedEmail)}`
          : "";
      router.push(`/login?registered=true${nextParam}`);
    } catch (err) {
      setError(err.message || t("register.errors.registrationFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-brand-50/40">
      <div className={`w-full ${form.role === "vendor" ? "max-w-3xl lg:max-w-4xl" : "max-w-md"} bg-white rounded-2xl shadow-xl shadow-brand-500/5 border border-brand-100 p-6 sm:p-10 transition-all duration-300`}>
        <div className="text-center mb-6">
          <h1 className="font-serif text-3xl font-bold text-ink">{t("register.title")}</h1>
          <p className="text-muted text-sm mt-1">
            {form.role === "vendor"
              ? t("register.vendorSubtitle")
              : t("register.customerSubtitle")}
          </p>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl font-medium mb-6">
            <div>{error}</div>
            {error.toLowerCase().includes("already registered") && (
              <div className="mt-2 pt-2 border-t border-rose-200/60">
                <Link
                  href={`/login${form.phone ? `?phone=${encodeURIComponent(form.phone)}` : form.email ? `?email=${encodeURIComponent(form.email)}` : ""}`}
                  className="font-bold underline text-rose-800 hover:text-rose-950 inline-flex items-center gap-1"
                >
                  <span>{t("register.alreadyHaveAccountSignIn")}</span>
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={submit} className="space-y-5">
          {!customerOnly && (
          <div>
            <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-2">
              {t("register.roleLabel")}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${form.role === "user"
                  ? "bg-gradient-to-r from-brand-600 to-brand-700 text-white shadow-md shadow-brand-500/20"
                  : "bg-brand-50 hover:bg-brand-100 text-ink border border-brand-200/60"
                  }`}
                onClick={() => setForm({ ...form, role: "user" })}
              >
                {t("register.roleCustomer")}
              </button>
              <button
                type="button"
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all ${form.role === "vendor"
                  ? "bg-gradient-to-r from-brand-600 to-brand-700 text-white shadow-md shadow-brand-500/20"
                  : "bg-brand-50 hover:bg-brand-100 text-ink border border-brand-200/60"
                  }`}
                onClick={() => setForm({ ...form, role: "vendor", vendorType: "Individual" })}
              >
                {t("register.roleVendor")}
              </button>
            </div>
          </div>
          )}

          <div className="space-y-4">
            <GoogleSignInButton
              onClick={handleGoogleRegister}
              busy={googleBusy}
              disabled={busy}
              label={form.role === "vendor" ? t("register.continueWithGoogleVendor") : t("register.continueWithGoogle")}
            />
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-brand-100" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-muted uppercase tracking-wider font-medium">
                  {t("register.orSignUpWithDetails")}
                </span>
              </div>
            </div>
          </div>

          {form.role === "vendor" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 pt-1">
              <div className="md:col-span-2 bg-brand-50 p-4 rounded-xl border border-brand-100">
                <h4 className="font-bold text-sm text-brand-700 mb-1">
                  {String(form.vendorType || "").toLowerCase().includes("vehicle")
                    ? t("register.vehicleDetailsTitle")
                    : t("register.vendorDetailsTitle")}
                </h4>
                <p className="text-xs text-muted m-0">
                  {String(form.vendorType || "").toLowerCase().includes("vehicle")
                    ? t("register.vehicleDetailsSubtitle")
                    : t("register.vendorDetailsSubtitle")}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.businessNameLabel")}
                </label>
                <input
                  required
                  placeholder={t("register.businessNamePlaceholder")}
                  value={form.businessName}
                  onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.ownerNameLabel")}
                </label>
                <input
                  required
                  placeholder={t("register.ownerNamePlaceholder")}
                  value={form.ownerName}
                  onChange={(e) => setForm({ ...form, ownerName: e.target.value, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.mobileLabel")}
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  placeholder={t("register.mobilePlaceholder")}
                  value={form.phone.replace(/^\+?91/, "").replace(/\D/g, "")}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                    setForm({ ...form, phone: digits });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.emailIdLabel")} <span className="text-muted font-normal normal-case">{t("register.optional")}</span>
                </label>
                <input
                  type="email"
                  placeholder={t("register.emailPlaceholderBusiness")}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.vendorTypeLabel")}
                </label>
                <select
                  value={form.vendorType}
                  onChange={(e) => setForm({ ...form, vendorType: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                >
                  <option value="Individual">{t("register.vendorTypeIndividual")}</option>
                  <option value="Business">{t("register.vendorTypeBusiness")}</option>
                  <option value="Vehicle Provider">{t("register.vendorTypeVehicle")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.pincodeLabel")}
                </label>
                <input
                  required
                  placeholder={t("register.pincodePlaceholder")}
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.addressLabel")}
                </label>
                <input
                  required
                  placeholder={t("register.addressPlaceholder")}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.cityLabel")}
                </label>
                <input
                  required
                  placeholder={t("register.cityPlaceholder")}
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.stateLabel")}
                </label>
                <input
                  required
                  placeholder={t("register.statePlaceholder")}
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.profilePhotoLabel")}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], "profile")}
                  disabled={uploadingPhoto}
                  className="block w-full text-xs text-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
                />
                {uploadingPhoto && <span className="text-xs text-brand-600 font-medium block mt-1">{t("register.uploadingLogo")}</span>}
                {form.profilePhoto && (
                  <div className="mt-2 flex items-center gap-2">
                    <img src={form.profilePhoto} alt={t("register.logoAlt")} className="w-9 h-9 rounded-full object-cover border border-brand-200" />
                    <span className="text-xs text-emerald-600 font-semibold">{t("register.logoUploaded")}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.coverPhotoLabel")}
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], "cover")}
                  disabled={uploadingCover}
                  className="block w-full text-xs text-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
                />
                {uploadingCover && <span className="text-xs text-brand-600 font-medium block mt-1">{t("register.uploadingCover")}</span>}
                {form.coverPhoto && (
                  <div className="mt-2 flex items-center gap-2">
                    <img src={form.coverPhoto} alt={t("register.coverAlt")} className="w-14 h-9 rounded-lg object-cover border border-brand-200" />
                    <span className="text-xs text-emerald-600 font-semibold">{t("register.coverUploaded")}</span>
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.vendorPasswordLabel")}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <div className="md:col-span-2 pt-2">
                <button
                  type="submit"
                  disabled={busy || uploadingPhoto || uploadingCover}
                  className="w-full py-3.5 px-4 rounded-xl text-white font-bold text-sm bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-md shadow-brand-500/20 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {busy ? t("register.registering") : t("register.registerVendorButton")}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.fullNameLabel")}
                </label>
                <input
                  required
                  placeholder={t("register.fullNamePlaceholder")}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              {/* Mobile Number */}
              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.mobileLabel")}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-gray-500 font-medium">
                    +91
                  </span>
                  <input
                    type="tel"
                    title={t("register.mobileTitle")}
                    placeholder="9876543210"
                    maxLength={10}
                    value={form.phone.replace(/^\+?91/, "").replace(/\D/g, "")}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setForm({ ...form, phone: digits });
                    }}
                    className="w-full pl-12 pr-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all font-mono"
                  />
                </div>
                <p className="text-xs text-muted mt-1">{t("register.mobileHelp")}</p>
              </div>

              {/* Email — OPTIONAL */}
              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5 flex items-center gap-2">
                  {t("register.emailLabel")}
                  <span className="text-muted font-normal normal-case tracking-normal">{t("register.emailOptionalHelp")}</span>
                </label>
                <input
                  type="email"
                  placeholder={t("register.emailPlaceholder")}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-xs font-bold text-ink uppercase tracking-wider mb-1.5">
                  {t("register.passwordLabel")}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-brand-200 bg-white text-ink text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 transition-all"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 rounded-xl text-white font-bold text-sm bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-500 hover:to-brand-600 shadow-md shadow-brand-500/20 disabled:opacity-50 transition-all cursor-pointer mt-2"
              >
                {busy ? t("register.registering") : t("register.createAccountButton")}
              </button>
            </div>
          )}
        </form>

        <p className="mt-6 text-center text-muted text-sm">
          {t("register.alreadyHaveAccount")}{" "}
          <Link href="/login" className="text-brand-700 font-bold hover:underline">
            {t("register.signInLink")}
          </Link>
        </p>
      </div>
    </div>
  );
}

