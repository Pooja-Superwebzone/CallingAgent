import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import { calculateDiscountPercentage, getCashbackPercentage, plans } from "./LandingPage";
import { FiArrowRight, FiClock, FiCreditCard } from "react-icons/fi";
import {
  createPaymentOrder,
  creditMinutesAfterPayment,
  PENDING_PAYMENT_KEY,
  PENDING_MINUTE_PURCHASE_KEY,
  appendCouponToPendingPayment,
} from "../../api/payment";
import CouponCheckoutModal from "./CouponCheckoutModal";
import service from "../../api/axios";

const DEFAULT_PLAN_ID = 8;
const DEFAULT_NORMAL_MINUTE_RATE = 15;
const DEFAULT_NORMAL_TIER2_RATE = 14;
const ENTERPRISE_CREDIT_MULTIPLIER = 3;
const CGST_RATE = 0.09;
const SGST_RATE = 0.09;

const pickNormalMinuteRate = (minutes) => {
  const m = Number(minutes);
  const safeM = Number.isFinite(m) ? m : 0;
  if (safeM >= 2000) return 13;
  if (safeM >= 1000) return 13.5;
  if (safeM >= 500) return DEFAULT_NORMAL_TIER2_RATE;
  return DEFAULT_NORMAL_MINUTE_RATE;
};

const formatRate = (amount) => Number(amount).toFixed(2);

const NORMAL_UPGRADE_PLANS = [
  {
    id: "six_month",
    title: "6 Month Plan",
    subtitle: "1000+ minutes",
    duration: "6 months",
    minMinutes: 1000,
    fixed: false,
    creditMultiplier: 1,
    accent: "indigo",
  },
  {
    id: "twelve_month",
    title: "12 Month Plan",
    subtitle: "1000+ minutes",
    duration: "12 months",
    minMinutes: 1000,
    fixed: false,
    creditMultiplier: 1,
    accent: "emerald",
  },
  {
    id: "enterprise",
    title: "Enterprise Client",
    subtitle: "Minimum 5000+ minutes purchased",
    duration: "Custom",
    minMinutes: 5000,
    fixed: false,
    creditMultiplier: ENTERPRISE_CREDIT_MULTIPLIER,
    fixedRate: DEFAULT_NORMAL_MINUTE_RATE,
    accent: "amber",
  },
];

const ACCENT_STYLES = {
  indigo: {
    badge: "bg-indigo-50 border-indigo-100 text-indigo-700",
    button: "bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500",
    ring: "border-indigo-200",
  },
  emerald: {
    badge: "bg-emerald-50 border-emerald-100 text-emerald-700",
    button: "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500",
    ring: "border-emerald-200",
  },
  amber: {
    badge: "bg-amber-50 border-amber-100 text-amber-700",
    button: "bg-amber-600 hover:bg-amber-700 focus:ring-amber-500",
    ring: "border-amber-200",
  },
};

const roundToTwo = (amount) => Number(Number(amount).toFixed(2));

const formatINR = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

const quoteForPurchasedMinutes = (minutes, creditMultiplier = 1, fixedRate = null) => {
  const purchased = Number(minutes);
  const safeMinutes = Number.isFinite(purchased) && purchased > 0 ? Math.floor(purchased) : 0;
  const multiplier =
    Number.isFinite(Number(creditMultiplier)) && Number(creditMultiplier) > 0
      ? Number(creditMultiplier)
      : 1;
  const lockedRate = Number(fixedRate);
  const rate =
    Number.isFinite(lockedRate) && lockedRate > 0
      ? lockedRate
      : pickNormalMinuteRate(safeMinutes);
  const subtotal = roundToTwo(safeMinutes * rate);
  const cgstAmount = roundToTwo(subtotal * CGST_RATE);
  const sgstAmount = roundToTwo(subtotal * SGST_RATE);
  return {
    purchasedMinutes: safeMinutes,
    rate,
    creditMultiplier: multiplier,
    creditMinutes: safeMinutes * multiplier,
    subtotal,
    cgstAmount,
    sgstAmount,
    totalWithTax: roundToTwo(subtotal + cgstAmount + sgstAmount),
  };
};

export default function UpgradeMinutesPage() {
  const navigate = useNavigate();
  const [showMonthlyPlans, setShowMonthlyPlans] = useState(false);
  const plansRef = useRef(null);
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [couponOriginalTotal, setCouponOriginalTotal] = useState(0);
  const pendingPlanRef = useRef(null);
  const [sixMonthMinutes, setSixMonthMinutes] = useState("1000");
  const [twelveMonthMinutes, setTwelveMonthMinutes] = useState("1000");
  const [enterpriseMinutes, setEnterpriseMinutes] = useState("5000");
  const [paymentLoading, setPaymentLoading] = useState(false);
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
  const cookieRoleLower = String(Cookies.get("role") || "").trim().toLowerCase();
  const profileRoleLower = String(profileDetails.role || "").trim().toLowerCase();
  const isChannelPartnerPlan =
    cookieRoleLower === "channelpartner" ||
    cookieRoleLower === "channel_partner" ||
    profileRoleLower === "channelpartner" ||
    profileRoleLower === "channel_partner";
  const isNormalUser = !isChannelPartnerPlan;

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
    } catch {
      /* keep cookie fallbacks */
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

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

  const startNormalPlanPayment = (plan, minutesInput) => {
    if (!userEmail) {
      toast.error("Email not found. Please login again.");
      return;
    }
    if (!profileDetails.userId) {
      toast.error("User id not found. Please refresh and try again.");
      return;
    }

    const parsed = Number(minutesInput);
    if (!Number.isFinite(parsed) || parsed < plan.minMinutes) {
      toast.error(`Enter at least ${plan.minMinutes} minutes.`);
      return;
    }

    const purchasedMinutes = Math.floor(parsed);
    const quote = quoteForPurchasedMinutes(
      purchasedMinutes,
      plan.creditMultiplier,
      plan.fixedRate
    );
    if (quote.totalWithTax <= 0) {
      toast.error("This plan cannot be purchased from here.");
      return;
    }

    const customerPhone = profileDetails.phoneNumber || Cookies.get("contact_no") || "";
    if (!customerPhone) {
      toast.error("Phone number not found. Please update profile and try again.");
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

    pendingPlanRef.current = {
      kind: "normal_minutes",
      plan,
      purchasedMinutes,
      quote,
    };
    setCouponOriginalTotal(quote.totalWithTax);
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
    const customerEmail = profileDetails.email || userEmail;

    setPaymentLoading(true);
    try {
      if (pending.kind === "normal_minutes") {
        const { plan, purchasedMinutes, quote } = pending;
        sessionStorage.setItem(
          PENDING_MINUTE_PURCHASE_KEY,
          JSON.stringify(
            appendCouponToPendingPayment(
              {
                type: "minutes",
                minutes: purchasedMinutes,
                creditMinutes: quote.creditMinutes,
                userId: profileDetails.userId,
                email: customerEmail,
                planId: DEFAULT_PLAN_ID,
                shareAmount: quote.subtotal,
                payableAmount: finalTotal,
                planTitle: plan.title,
              },
              coupon
            )
          )
        );

        const response = await createPaymentOrder({
          name: customerName,
          email: customerEmail,
          phoneNumber: customerPhone,
          totalPayment: finalTotal,
          orderDesc: `Richa ${plan.title} - ${purchasedMinutes} minutes`,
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
          email: customerEmail,
          planId: DEFAULT_PLAN_ID,
          userId: profileDetails.userId,
          minutes: quote.creditMinutes,
          authToken,
        });
        sessionStorage.removeItem(PENDING_MINUTE_PURCHASE_KEY);
        toast.success(
          `Payment successful! ${quote.creditMinutes} minutes credited.`
        );
        navigate("/minutes", { replace: true });
        return;
      }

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
      sessionStorage.removeItem(PENDING_MINUTE_PURCHASE_KEY);
      toast.error(e?.message || "Payment failed. Please try again.");
    } finally {
      setPaymentLoading(false);
    }
  };

  const kingPlan = useMemo(() => {
    return (
      plans.find((p) => p.link === "richa-king-pack") ||
      plans.find((p) => String(p.title || "").toLowerCase().includes("king pack")) ||
      plans.find((p) => String(p.title || "").toLowerCase().includes("king"))
    );
  }, []);

  const getPlanMinutesValue = (plan) => {
    if (plan.id === "six_month") return sixMonthMinutes;
    if (plan.id === "twelve_month") return twelveMonthMinutes;
    return enterpriseMinutes;
  };

  const setPlanMinutesValue = (plan, value) => {
    if (plan.id === "six_month") setSixMonthMinutes(value);
    if (plan.id === "twelve_month") setTwelveMonthMinutes(value);
    if (plan.id === "enterprise") setEnterpriseMinutes(value);
  };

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
          </div>
        </div>

        {isNormalUser ? (
          <section className="mt-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-indigo-600 uppercase tracking-wide">
                  Prepaid Talktime Plans
                </p>
                <h2 className="text-xl sm:text-2xl font-bold mt-1 text-slate-900">
                  Choose a minutes pack
                </h2>
                <p className="text-slate-600 mt-1 text-sm">
                  6 and 12 month plans use talktime slabs (₹15 / ₹14 / ₹13.50 / ₹13). Enterprise is ₹15/min with 3x minutes (buy 5000, get 15000). GST extra.
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
              {NORMAL_UPGRADE_PLANS.map((plan) => {
                const styles = ACCENT_STYLES[plan.accent];
                const minutesValue = getPlanMinutesValue(plan);
                const parsedMinutes = Number(minutesValue);
                const minutesValid =
                  Number.isFinite(parsedMinutes) && parsedMinutes >= plan.minMinutes;
                const quote = quoteForPurchasedMinutes(
                  minutesValid ? parsedMinutes : plan.minMinutes,
                  plan.creditMultiplier,
                  plan.fixedRate
                );
                const showBonus = plan.creditMultiplier > 1;

                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border bg-white p-5 shadow-sm ${styles.ring}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-slate-900">{plan.title}</h3>
                        <p className="text-sm text-slate-600 mt-1">{plan.subtitle}</p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${styles.badge}`}
                      >
                        {plan.duration}
                      </span>
                    </div>

                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
                      <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2">
                        <span className="text-xl font-extrabold text-slate-900">
                          {formatRate(quote.rate)}
                        </span>
                        <span className="text-slate-400">x</span>
                        <span className="text-base font-semibold text-slate-900">
                          {quote.purchasedMinutes || plan.minMinutes}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="text-slate-500">/min + GST</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(quote.subtotal)}
                        </span>
                      </div>
                      {showBonus ? (
                        <p className="mt-2 text-sm font-semibold text-emerald-700">
                          Get {plan.creditMultiplier}x minutes
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-slate-500">
                          Rate uses volume discount: ₹15 / ₹14 / ₹13.50 / ₹13
                        </p>
                      )}
                    </div>

                    {plan.fixed ? (
                      <div className="mt-4 text-sm text-slate-600">
                        Purchase <span className="font-semibold text-slate-900">{plan.minMinutes}</span> minutes
                      </div>
                    ) : (
                      <label className="mt-4 block">
                        <span className="text-sm font-semibold text-slate-700">
                          Minutes to purchase (min {plan.minMinutes})
                        </span>
                        <input
                          type="number"
                          min={plan.minMinutes}
                          step={100}
                          value={minutesValue}
                          onChange={(e) => setPlanMinutesValue(plan, e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500"
                        />
                      </label>
                    )}

                    {showBonus ? (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
                        You will receive {quote.creditMinutes.toLocaleString("en-IN")} minutes ({plan.creditMultiplier}x on {quote.purchasedMinutes} purchased).
                      </div>
                    ) : null}

                    <div className="mt-4 space-y-2 text-sm text-slate-600">
                      <div className="flex items-center justify-between">
                        <span>You get</span>
                        <span className="font-semibold text-slate-900">
                          {quote.creditMinutes.toLocaleString("en-IN")} minutes
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Subtotal</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(quote.subtotal)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>GST (18%)</span>
                        <span className="font-semibold text-slate-900">
                          {formatINR(quote.cgstAmount + quote.sgstAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                        <span className="font-semibold text-slate-900">Total payable</span>
                        <span className="text-lg font-extrabold text-slate-900">
                          {formatINR(quote.totalWithTax)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={paymentLoading || !minutesValid}
                      onClick={() => startNormalPlanPayment(plan, minutesValue)}
                      className={`mt-4 w-full rounded-xl text-white font-semibold py-2.5 transition focus:outline-none focus:ring-2 ${styles.button} ${
                        paymentLoading || !minutesValid ? "opacity-60 cursor-not-allowed" : ""
                      }`}
                    >
                      {paymentLoading ? "Processing..." : "Buy this plan"}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-700">
                <FiArrowRight size={18} />
              </div>
              <div className="flex-1">
                <div className="text-lg font-bold text-slate-900">Monthly Subscription</div>
                <p className="text-sm text-slate-600 mt-1">
                  Continue with subscription plans and pay monthly.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowMonthlyPlans(true);
                setTimeout(
                  () =>
                    plansRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    }),
                  50
                );
              }}
              className="mt-4 w-full rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2.5 transition focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              View Plans
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
                <FiClock size={18} />
              </div>
              <div className="flex-1">
                <div className="text-lg font-bold text-slate-900">Minutes Purchase</div>
                <p className="text-sm text-slate-600 mt-1">
                  Buy minutes based on usage (tier pricing).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/minutes")}
              className="mt-4 w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 transition focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              Open Minutes
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 rounded-xl bg-fuchsia-50 border border-fuchsia-100 flex items-center justify-center text-fuchsia-700">
                <FiCreditCard size={18} />
              </div>
              <div className="flex-1">
                <div className="text-lg font-bold text-slate-900">Purchase Pack Directly</div>
                <p className="text-sm text-slate-600 mt-1">Buy the King pack immediately.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => startCashfreePlanPayment(kingPlan)}
              className="mt-4 w-full rounded-xl bg-fuchsia-600 hover:bg-fuchsia-700 text-white font-semibold py-2.5 transition focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
            >
              Buy King Pack
            </button>
          </div>
        </div>

        {showMonthlyPlans && (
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
                {plans.map((plan) => (
                  <button
                    key={`${plan.link}-${plan.title}`}
                    type="button"
                    onClick={() => startCashfreePlanPayment(plan)}
                    className="group relative flex min-h-[320px] w-full flex-col rounded-3xl border border-slate-200 bg-white p-6 text-left text-slate-900 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                  >
                    {calculateDiscountPercentage(plan) && (
                      <div className="absolute -top-2 -right-2 z-10">
                        <span className="bg-red-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                          {calculateDiscountPercentage(plan)}% OFF
                        </span>
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold leading-tight">{plan.title}</h3>
                        {plan.subtitle ? (
                          <span className="inline-block mt-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100">
                            {plan.subtitle}
                          </span>
                        ) : null}
                      </div>

                      {getCashbackPercentage(plan) !== null && (
                        <div className="flex-shrink-0">
                          <div className="relative w-14 h-14">
                            <div className="absolute -inset-1 bg-yellow-200 rounded-full blur-md opacity-70" />
                            <div className="relative w-full h-full bg-[#FFFF00] rounded-full flex flex-col items-center justify-center shadow-lg border-2 border-white">
                              <div className="text-center">
                                <div className="text-[10px] font-black text-[#000000] leading-none">
                                  {getCashbackPercentage(plan)}%
                                </div>
                                <div className="text-[6px] font-bold text-[#000000] leading-tight mt-0.5 uppercase tracking-wide">
                                  CASHBACK
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <p className="mt-2 text-sm text-slate-600 min-h-[20px]">{plan.subtitle}</p>

                    <div className="mt-4 flex items-baseline justify-between">
                      <div className="flex flex-col">
                        {plan.original && (
                          <span className="text-sm line-through text-slate-400">{plan.original}</span>
                        )}
                        <span className="text-2xl font-extrabold">{plan.price}</span>
                      </div>
                      <span className="text-sm text-slate-500">+GST</span>
                    </div>

                    <div className="mt-auto">
                      <div className="inline-flex w-full justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow transition hover:bg-indigo-700">
                        Get started
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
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
