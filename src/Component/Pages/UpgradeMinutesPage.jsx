import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { FiArrowRight, FiClock, FiCreditCard } from "react-icons/fi";
import { Bot } from "lucide-react";
import {
  createPaymentOrder,
  creditMinutesAfterPayment,
  PENDING_PAYMENT_KEY,
  appendCouponToPendingPayment,
} from "../../api/payment";
import CouponCheckoutModal from "./CouponCheckoutModal";
import service from "../../api/axios";
import { getMyPlan, isEnterprisePlanValue } from "../../api/userPlansApi";
import { getUpgradeSubscriptionPlans } from "../../api/richaSubscriptionPlansApi";

const BUTTON_CLASS = {
  orange: "bg-amber-600 hover:bg-amber-700 focus:ring-amber-500",
  navy: "bg-slate-900 hover:bg-slate-800 focus:ring-indigo-500",
  green: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
  magenta: "bg-fuchsia-600 hover:bg-fuchsia-700 focus:ring-fuchsia-500",
  purple: "bg-violet-600 hover:bg-violet-700 focus:ring-violet-500",
  primary: "bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500",
};

const ICON_CLASS = {
  orange: "bg-amber-50 border-amber-100 text-amber-700",
  navy: "bg-indigo-50 border-indigo-100 text-indigo-700",
  green: "bg-emerald-50 border-emerald-100 text-emerald-700",
  magenta: "bg-fuchsia-50 border-fuchsia-100 text-fuchsia-700",
  purple: "bg-violet-50 border-violet-100 text-violet-700",
  primary: "bg-indigo-50 border-indigo-100 text-indigo-700",
};

function planIcon(slug) {
  if (slug === "minutes_purchase") return FiClock;
  if (slug === "purchase_king_pack") return FiCreditCard;
  if (slug === "tithi_ai_service" || slug === "tithi_ai_plan") return Bot;
  return FiArrowRight;
}

function formatOriginalPrice(plan) {
  const amount = Number(plan?.original_price);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  return `₹ ${amount.toLocaleString("en-IN")}`;
}

function formatDisplayPrice(plan) {
  if (plan?.is_free || String(plan?.display_price || "").trim().toLowerCase() === "free") {
    return "Free";
  }
  if (plan?.display_price != null && String(plan.display_price).trim() !== "") {
    return String(plan.display_price);
  }
  if (plan?.current_price != null && Number(plan.current_price) > 0) {
    return `₹ ${Number(plan.current_price).toLocaleString("en-IN")}`;
  }
  return "";
}

export default function UpgradeMinutesPage() {
  const navigate = useNavigate();
  const [showMonthlyPlans, setShowMonthlyPlans] = useState(false);
  const plansRef = useRef(null);
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [couponOriginalTotal, setCouponOriginalTotal] = useState(0);
  const pendingPlanRef = useRef(null);
  const [isEnterprisePlan, setIsEnterprisePlan] = useState(false);
  const [catalog, setCatalog] = useState({
    enterprise: [],
    services: [],
    subscriptions: [],
  });
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState("");
  const [profileDetails, setProfileDetails] = useState({
    userId: "",
    name: "",
    email: "",
    phoneNumber: "",
    role: "",
  });

  const userEmail = useMemo(
    () => profileDetails.email || Cookies.get("email") || "",
    [profileDetails.email]
  );

  const extractNumber = (str) => {
    if (!str) return 0;
    const cleaned = String(str).replace(/[₹Rs.,\s\/-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  };

  const fetchProfile = useCallback(async () => {
    try {
      const res = await service.get("Profile", {
        headers: { Authorization: `Bearer ${Cookies.get("CallingAgent")}` },
      });
      const profile = res?.data?.data || {};
      const mins = profile?.twilio_user_minute || {};
      const twoWayMinsObj = profile?.twilio_two_way_user_minute || {};
      const resolvedUserId =
        twoWayMinsObj?.user_id ||
        mins?.user_id ||
        profile?.id ||
        profile?.user_id ||
        profile?.twilio_create_id ||
        "";

      setProfileDetails({
        userId: resolvedUserId,
        name:
          profile?.name ||
          profile?.emp_name ||
          profile?.full_name ||
          profile?.username ||
          "",
        email: profile?.email || profile?.emp_email || Cookies.get("email") || "",
        phoneNumber:
          profile?.contact_no ||
          profile?.phone_no ||
          profile?.phone ||
          profile?.mobile ||
          profile?.mobile_no ||
          Cookies.get("contact_no") ||
          "",
        role: String(profile?.role ?? profile?.user_role ?? "").trim(),
      });

      let enterprise = isEnterprisePlanValue(profile);
      try {
        const plan = await getMyPlan();
        if (plan) enterprise = Boolean(plan.is_enterprise);
      } catch {
        /* profile plan_type remains the fallback */
      }
      setIsEnterprisePlan(enterprise);
    } catch {
      setIsEnterprisePlan(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const loadCatalog = useCallback(async () => {
    setPlansLoading(true);
    setPlansError("");
    try {
      const next = await getUpgradeSubscriptionPlans();
      setCatalog(next);
    } catch (error) {
      setCatalog({ enterprise: [], services: [], subscriptions: [] });
      setPlansError(error?.message || "Failed to load plans.");
    } finally {
      setPlansLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const startCashfreePlanPayment = (plan) => {
    if (!userEmail) {
      toast.error("Email not found. Please login again.");
      return;
    }
    if (!plan?.title) {
      toast.error("Plan not available.");
      return;
    }
    if (!window.cashfree) {
      if (typeof window !== "undefined" && window.Cashfree) {
        window.cashfree = window.Cashfree({ mode: "production" });
      }
    }
    if (!window.cashfree) {
      toast.error("Payment gateway is not ready yet. Please refresh and try again.");
      return;
    }

    const baseAmount = extractNumber(plan.price);
    if (!baseAmount || baseAmount <= 0) {
      toast.error("This plan cannot be purchased from here.");
      return;
    }

    const customerPhone = profileDetails.phoneNumber || Cookies.get("contact_no") || "";
    if (!customerPhone) {
      toast.error("Phone number not found. Please update profile and try again.");
      return;
    }

    pendingPlanRef.current = { kind: "pack", plan };
    setCouponOriginalTotal(Number((baseAmount * 1.18).toFixed(2)));
    setCouponModalOpen(true);
  };

  const proceedPlanPayment = async (finalTotal, coupon) => {
    setCouponModalOpen(false);
    const pending = pendingPlanRef.current;
    if (!pending) return;

    const customerName =
      profileDetails.name ||
      Cookies.get("name") ||
      localStorage.getItem("userName") ||
      "Customer";
    const customerPhone = profileDetails.phoneNumber || Cookies.get("contact_no") || "";

    try {
      const plan = pending.plan;
      sessionStorage.setItem(
        PENDING_PAYMENT_KEY,
        JSON.stringify(
          appendCouponToPendingPayment(
            {
              type: "plan",
              email: userEmail,
              planId: Cookies.get("role") === "channelpartner" ? 18 : 8,
              planTitle: plan.title,
              payableAmount: finalTotal,
            },
            coupon
          )
        )
      );

      const response = await createPaymentOrder({
        name: customerName,
        email: userEmail,
        phoneNumber: customerPhone,
        totalPayment: finalTotal,
        orderDesc: `Richa Plan Purchase - ${plan.title}`,
      });

      const paymentSessionId = response?.payment_id || "";
      if (!paymentSessionId) {
        throw new Error("Payment session id was not returned from create order API.");
      }

      const result = await window.cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_self",
      });

      if (result?.error) {
        throw new Error(result.error?.message || "Payment failed.");
      }

      const ok =
        result?.paymentDetails ||
        result?.order?.order_status === "PAID" ||
        result?.transaction?.txStatus === "SUCCESS";

      if (!ok) {
        if (result?.redirect) return;
        throw new Error("Payment was not completed.");
      }

      const authToken =
        Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken") || "";
      await creditMinutesAfterPayment({
        email: userEmail,
        planId: Cookies.get("role") === "channelpartner" ? 18 : 8,
        authToken,
      });
      sessionStorage.removeItem(PENDING_PAYMENT_KEY);
      toast.success("Payment successful!");
      navigate("/agents_page", { replace: true });
    } catch (e) {
      sessionStorage.removeItem(PENDING_PAYMENT_KEY);
      toast.error(e?.message || "Payment failed. Please try again.");
    }
  };

  const openCatalogPlan = (plan) => {
    const slug = String(plan?.slug || "");
    if (slug === "monthly_subscription") {
      setShowMonthlyPlans(true);
      setTimeout(
        () =>
          plansRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          }),
        50
      );
      return;
    }
    if (slug === "minutes_purchase" || slug === "enterprise_client") {
      navigate("/minutes");
      return;
    }
    if (slug === "tithi_ai_service" || slug === "tithi_ai_plan") {
      navigate("/tithi-ai");
      return;
    }
    if (slug === "certified_ai_training") {
      navigate("/certified-ai-training");
      return;
    }
    if (slug === "ai_sales_agency") {
      navigate("/minutes");
      return;
    }

    const amount = Number(plan?.current_price);
    if (!plan?.is_free && Number.isFinite(amount) && amount > 0) {
      startCashfreePlanPayment({ title: plan.title, price: String(amount) });
      return;
    }
    toast.error("This plan cannot be purchased from here.");
  };

  const hasMonthlyOption = catalog.services.some(
    (plan) => plan.slug === "monthly_subscription"
  );
  const showSubscriptionPlans = showMonthlyPlans || !hasMonthlyOption;

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-6xl">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100">
              Upgrade & Billing
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Upgrade Plan
            </h1>
            <p className="text-slate-600 mt-1">Choose how you want to upgrade.</p>
            {userEmail ? (
              <p className="text-xs text-slate-500 mt-1">
                Payment will open for <span className="font-semibold">{userEmail}</span>
              </p>
            ) : null}
            <p className="mt-2 inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
              Plan: {isEnterprisePlan ? "Enterprise" : "Normal"}
            </p>
          </div>
        </div>

        {plansLoading ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-4 py-8 text-sm text-slate-500">
            Loading plans...
          </div>
        ) : null}
        {plansError ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-700">
            <p>{plansError}</p>
            <button
              type="button"
              onClick={loadCatalog}
              className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : null}

        {catalog.enterprise.map((plan) => (
          <section
            key={plan.id ?? plan.slug}
            className="mt-6 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm"
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              {plan.badge_text || plan.title}
            </div>
            <p className="mt-2 text-sm sm:text-base text-slate-700">
              {plan.description || plan.title}
            </p>
            <button
              type="button"
              onClick={() => openCatalogPlan(plan)}
              className="mt-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold px-5 py-2.5 transition focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              {plan.button_text || "Buy minutes"}
            </button>
          </section>
        ))}

        {catalog.services.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
            {catalog.services.map((plan) => {
              const Icon = planIcon(plan.slug);
              const variant = plan.button_variant || "primary";
              return (
                <div
                  key={plan.id ?? plan.slug}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`h-11 w-11 rounded-xl border flex items-center justify-center ${
                        ICON_CLASS[variant] || ICON_CLASS.primary
                      }`}
                    >
                      <Icon size={18} />
                    </div>
                    <div className="flex-1">
                      <div className="text-lg font-bold text-slate-900">{plan.title}</div>
                      {plan.description ? (
                        <p className="text-sm text-slate-600 mt-1">{plan.description}</p>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCatalogPlan(plan)}
                    className={`mt-4 w-full rounded-xl text-white font-semibold py-2.5 transition focus:outline-none focus:ring-2 ${
                      BUTTON_CLASS[variant] || BUTTON_CLASS.primary
                    }`}
                  >
                    {plan.button_text || "Continue"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        {showSubscriptionPlans && catalog.subscriptions.length > 0 ? (
          <section ref={plansRef} className="pt-10">
            <div className="mx-auto max-w-7xl">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wide">
                    Subscription Plans
                  </p>
                  <h2 className="text-3xl font-bold mt-1 text-slate-900">
                    Choose your Richa plan
                  </h2>
                  <p className="text-slate-600 mt-2">
                    Clicking a plan will open payment with your email.
                  </p>
                </div>
              </div>

              <div className="mt-8 grid gap-6 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
                {catalog.subscriptions.map((plan) => {
                  const original = formatOriginalPrice(plan);
                  const price = formatDisplayPrice(plan);
                  return (
                    <button
                      key={plan.id ?? plan.slug}
                      type="button"
                      onClick={() => openCatalogPlan(plan)}
                      className="group relative flex min-h-[320px] w-full flex-col rounded-3xl border border-slate-200 bg-white p-6 text-left text-slate-900 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold leading-tight">{plan.title}</h3>
                          {plan.badge_text ? (
                            <span className="inline-block mt-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100">
                              {plan.badge_text}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <p className="mt-2 text-sm text-slate-600 min-h-[20px]">
                        {plan.description || ""}
                      </p>

                      <div className="mt-4 flex items-baseline justify-between">
                        <div className="flex flex-col">
                          {original ? (
                            <span className="text-sm line-through text-slate-400">{original}</span>
                          ) : null}
                          <span className="text-2xl font-extrabold">{price || "—"}</span>
                        </div>
                        {plan.tax_label ? (
                          <span className="text-sm text-slate-500">{plan.tax_label}</span>
                        ) : null}
                      </div>

                      <div className="mt-auto">
                        <div className="inline-flex w-full justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow transition hover:bg-indigo-700">
                          {plan.button_text || "Get started"}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}
      </div>
      <CouponCheckoutModal
        open={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        originalTotal={couponOriginalTotal}
        onProceed={proceedPlanPayment}
      />
    </div>
  );
}
